import { getModuleHost } from './runtime-session.js';
import { libraryLease, newId, openExternal, palette, records, refreshLibraryScreen, rowId, safeURL, saveRecord, titleOf } from './glow-library-store.mjs';
import { openRecordEditor } from './glow-library-form.mjs';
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
  FILMS.splice(0, FILMS.length, ...(snapshot?.saved.movies || []).filter(row => !row.skipped).map(record => {
    const row = record;
    const c = catalogueItem(row);
    const seasons = Array.isArray(row.episodes) ? row.episodes.filter(season => Number.isInteger(season.count) && season.count > 0) : [];
    const series = seasons.length ? { seasons,
      cur: Math.min(seasons.length - 1, seasonSelection.get(record.id) || 0),
      eps: seasons.map(season => season.count), seen: seasons.map(season => season.seen?.length || 0) } : null;
    return { ...c, id: rowId(record.id), st: phase[row.status] || 'want', k: kindOf(c), p: palette,
      sh: 'ring', bm: !!row.pinned, r: Math.min(10, Math.max(0, Number(row.rating) || 0)), rev: row.review || '',
      desc: row.plot || row.hook || row.description, d: row.minutes > 0 ? Number(row.minutes) + ' мин' : '', series, record };
  }));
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
    seasonSelection.clear();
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
  return records('movies').find(row => (candidate.i && imdbId(row.imdbUrl) === candidate.i) ||
    (norm(row.title || '') === norm(candidate.t) && (!row.year || !candidate.y || row.year === candidate.y)));
}
async function saveCandidate(candidate, stage, control) {
  const row = candidate.record;
  const existing = match(candidate);
  const key = candidate.i || candidate.t + candidate.y;
  if (!candidateIds.has(key)) candidateIds.set(key, newId());
  control.disabled = true;
  const id = await saveRecord('movies', existing?.id || candidateIds.get(key), target => {
    const [genre = '', ...tags] = movieGenres(row);
    if (!existing) Object.assign(target, {
      title: candidate.t, year: candidate.y || undefined, kind: candidate.s ? 'series' : 'movie', originalTitle: row.originalTitle || '',
      genre, tags, description: row.why || '', imdbUrl: row.imdbUrl || '', kinopoiskUrl: row.kpUrl || '',
      kinopoiskRating: candidate.kp, imdbRating: candidate.im, coverPath: safeURL(row.poster || row.coverPath),
    });
    target.status = status[stage];
    target.skipped = stage === 'dropped';
  }, { create: !existing });
  control.disabled = false;
  if (id) { candidateIds.delete(key); sfx('pick'); buzz(8); }
  return id;
}

const rawFind = openFS;
openFS = mode => {
  searchVersion++;
  rawFind(mode);
  $('#fsres').candidates = null;
  $('#fsres').replaceChildren();
};
let searchDelay;
$('#fsq').oninput = event => {
  clearTimeout(searchDelay);
  const input = event.currentTarget;
  const term = input.value.trim();
  const version = ++searchVersion;
  const lease = libraryLease();
  const box = $('#fsres');
  const mine = term ? FILMS.filter(film => norm(film.t).includes(norm(term))).map(f => fsRow(f, true)).join('') : '';
  box.innerHTML = mine;
  if (term.length < 2) return;
  searchDelay = setTimeout(async () => {
    try {
      const answer = await movieCall('movie_find', { query: term.slice(0, 500) });
      if (version !== searchVersion || lease !== libraryLease() || !$('#fsheet').classList.contains('on')) return;
      const candidates = (answer.found || []).filter(item => item?.title).map(catalogueItem).filter(c => !match(c));
      const rows = candidates.map((c, i) => fsRow({ ...catFilm(c), i: String(i), s: c.s }, false)).join('');
      box.innerHTML = mine + rows + (!rows && !mine ? '<div class="empty">Ничего не нашлось</div>' : '');
      box.candidates = candidates;
    } catch {
      if (version === searchVersion && lease === libraryLease() && $('#fsheet').classList.contains('on')) box.innerHTML = mine + '<div class="empty">Каталог недоступен</div>';
    }
  }, 300);
};
$('#fsres').addEventListener('click', async event => {
  const add = event.target.closest('[data-addc]');
  if (!add) return;
  event.stopImmediatePropagation();
  const candidate = $('#fsres').candidates?.[Number(add.dataset.addc)];
  if (!candidate) return;
  const id = await saveCandidate(candidate, 'want', add);
  if (id && add.isConnected) { add.disabled = true; add.innerHTML = ic.check; add.setAttribute('aria-label', 'Добавлено'); }
}, true);

const filmGridBinding = bindFilms;
bindFilms = screen => {
  filmGridBinding(screen);
  screen.removeEventListener('click', screen._bmH, true);
  const $deck = $('#deck', screen);
  const saveWatching = async (film, card) => {
    if (!film || card?.dataset.saving || $deck.matches('.flying, .shuf')) return;
    if (card) card.dataset.saving = '1';
    const end = { translate: '65px 0' };
    if (fadeFilmContent()) end.opacity = .25;
    const flight = card && !reduce && !sysReduce ? card.animate([{}, end], { duration: 240 }) : null;
    const ok = await saveRecord('movies', film.record.id, target => { target.status = status.watching; });
    flight?.cancel();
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
    if (film) void saveRecord('movies', film.record.id, target => { target.pinned = !film.bm; });
  }, true);
  if (!marathonsLoaded && !marathonsPending) void loadMarathons();
  $('[data-newmar]', screen).addEventListener('click', () => { marathonDraft = null; editingMarathon = null; });
};

const rawFilm = R.film;
R.film = () => {
  const f = filmById(S.film);
  if (!f) return '<div class="glass empty">Фильм недоступен</div>';
  return rawFilm() + '<button class="btn glass" data-film-similar>Похожие</button><div id="film-similar"></div>';
};
const rawEpisodes = epsHTML;
epsHTML = s => {
  if (!s.seasons) return rawEpisodes(s);
  const season = s.seasons[s.cur];
  const seen = new Set(season.seen || []);
  const next = Array.from({ length: season.count }, (_, i) => i + 1).find(i => !seen.has(i));
  return Array.from({ length: season.count }, (_, i) => i + 1).map(i =>
    `<button class="ep${seen.has(i) ? ' on' : i === next ? ' next' : ''}" data-ep="${i}" aria-label="Серия ${i}" aria-pressed="${seen.has(i)}">${i}</button>`).join('');
};
const prototypeFilm = bindFilm;
bindFilm = screen => {
  const f = filmById(S.film);
  if (!f) return;
  prototypeFilm(screen);
  const filmId = f.record.id;
  const same = () => curId() === 'film' && S.film === f.id;
  const update = async (fn, repaint = true) => {
    const result = await saveRecord('movies', filmId, fn);
    if (repaint && same()) {
      const input = $('#frev', screen);
      const draft = input?.value;
      const reviewBefore = filmById(f.id)?.record.review || '';
      refreshLibraryScreen('film');
      if (input && draft !== reviewBefore) $('#frev', screen).value = draft;
    }
    return result;
  };
  const play = $('[data-fplay]', screen);
  const url = safeURL(f.record.where) || safeURL(f.record.kinopoiskUrl) || safeURL(f.record.imdbUrl);
  play.disabled = !url;
  play.onclick = () => {
    if (openExternal(url) && f.st === 'want') void update(target => { target.status = status.watching; });
  };
  $$('[data-st]', screen).forEach(button => {
    button.onclick = () => void update(target => { target.status = status[button.dataset.st]; });
  });
  const stars = $('#stars', screen);
  const rate = $('#frate', screen);
  const pointerUp = stars.onpointerup;
  const keyDown = rate.onkeydown;
  stars.onpointerup = event => {
    pointerUp(event);
    const score = f.r;
    void update(target => { target.rating = score; if (!f.series && phase[target.status] !== 'done') target.status = status.done; });
  };
  rate.onkeydown = event => {
    if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    keyDown(event);
    const score = f.r;
    void update(target => { target.rating = score; }, false);
  };
  const review = $('#frev', screen);
  review.oninput = null;
  const sendReview = () => {
    const text = review.value.trim();
    if (text !== (filmById(f.id)?.record.review || '')) void update(target => { target.review = text; }, false);
  };
  review.onchange = sendReview;
  if (f.series) {
    const eps = $('#eps', screen);
    const show = () => { eps.innerHTML = epsHTML(f.series); };
    show();
    $$('[data-season]', screen).forEach((button, index) => {
      button.textContent = 'Сезон ' + f.series.seasons[index].n;
      button.onclick = () => {
        f.series.cur = index;
        seasonSelection.set(filmId, index);
        $$('[data-season]', screen).forEach(node => node.classList.toggle('on', node === button));
        show();
      };
    });
    eps.onclick = event => {
      const button = event.target.closest('[data-ep]');
      if (!button) return;
      const episode = Number(button.dataset.ep);
      const season = f.series.seasons[f.series.cur];
      const seen = new Set(season.seen || []);
      seen.has(episode) ? seen.delete(episode) : seen.add(episode);
      void update(target => {
        const found = target.episodes?.find(row => row.n === season.n);
        if (found) found.seen = [...seen];
      });
    };
  }
  const similar = $('[data-film-similar]', screen);
  similar.onclick = async () => {
    similar.disabled = true;
    const target = $('#film-similar', screen);
    try {
      const answer = await movieCall('movie_similar', { title: f.t, original_title: f.record.originalTitle, year: f.y || null, kind: f.record.kind });
      if (!same() || !similar.isConnected) return;
      renderPicks(target, (answer.picks || []).map(catalogueItem), answer.note);
    } catch { if (same() && similar.isConnected) toast('Не удалось подобрать похожие фильмы'); }
    finally { similar.disabled = false; }
  };
};
export function editFilm() {
  const film = filmById(S.film);
  if (film) openRecordEditor('movies', film.record, { deleted: pop });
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
  if (lease !== libraryLease() || !window.sorokaPlannerSession.isCurrent(owner) || !answer || answer.error) throw Error('universe_unavailable');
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
async function findMarathonCollections(term, current) {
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

function showMarathonPart(part) {
  const candidate = { ...part, i: part.i, record: {
    ...part.record, imdbUrl: 'https://www.imdb.com/title/' + part.i + '/',
    kpUrl: /^\d+$/.test(part.part?.kpId || '') ? 'https://www.kinopoisk.ru/' + (part.s ? 'series/' : 'film/') + part.part.kpId + '/' : '',
  } };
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
    try {
      const raw = m.record;
      const answer = await universe('save', { id: raw.id, version: raw.version, title: raw.title, parts: raw.parts, source: raw.source,
        description: raw.description, order_mode: raw.order_mode, include_series: raw.include_series,
        progress: { ...raw.progress, [id]: !m.seen.has(id) } });
      const updated = replaceMarathon(answer.list);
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

