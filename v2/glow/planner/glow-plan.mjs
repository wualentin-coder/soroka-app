import { getModuleHost, openPlannerRuntime } from './runtime-session.js';
import { connectGlowWeb } from './glow-web-shell.mjs';
import { createPlannerOfflineCache } from './planner-offline.mjs';
import { createListQueue } from './planner-list-queue.mjs';
import { showPlanTicket, clearPlanTicket } from './glow-plan-tickets.mjs';
import { adoptSaved, openSavedRecord } from './glow-saved.mjs';
import { openSavedNote } from './glow-notes.mjs';
import { listModel } from './glow-library-lists.mjs';
import { connectNoteWrites } from './glow-notes.mjs';
import { connectLibrary, libraryScreens, setLibrary, rowId } from './glow-library-store.mjs';
import { connectMetrics } from './glow-metrics.mjs';
import { adoptFinance, connectFinance } from './glow-finance.mjs';
import { connectRender } from './glow-render.mjs';
import { connectMoreRecords } from './glow-more-records.mjs';
import { connectMoreSecure } from './glow-more-secure.mjs';
import { connectMorePc } from './glow-more-pc.mjs';
import { connectMoreConnections } from './glow-more-connections.mjs';
import { connectPlants } from './glow-plants.mjs';
import { applyMoreLayout, connectMoreSettings } from './glow-more-settings.mjs';

const root = document.documentElement;
const practiceVisual = root.dataset.glowPractice === 'prototype';
const priorityColors = { high: '--a1', low: '--a2', medium: '--a3' };
const colorPriorities = { '--a1': 'high', '--a2': 'low', '--a3': 'medium' };
const validTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value || '') ? value : '';
const minutesOfDay = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const dateKey = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
  .map((part, i) => String(part).padStart(i === 0 ? 4 : 2, '0')).join('-');

let state = null;
let lastAdoptedJson = '';
let openMetric;
let plants = null;
let runtime = null;
let assistant = null;
let busy = false;
let formId = null;
let entryForm = null;
let projectForAdd = '';
let days = new Map();
let clock = '';
let clockTimer = 0;
let agendaTimer = 0;
let pendingWriteKey = null;
let booting = root.dataset.glowRelease === 'true';
let showingCachedPlan = false;
let showingStartData = false;
let firstLoad = Promise.resolve();
const practiceRoutes = new Set(['practice', 'sport', 'english', 'piano']);

const demoBindBody = bindBody;
const demoBindTaskList = bindTaskList;
const demoOpenAdd = openAdd;
const demoNearHTML = nearHTML;

function dateDistance(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null;
  const value = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(value) ? (value - Date.parse(`${dateKey(TODAY)}T00:00:00Z`)) / 86400000 : null;
}

function updateClock(timezone, first) {
  let zone = timezone || 'Europe/Moscow';
  try { new Intl.DateTimeFormat('sv-SE', { timeZone: zone }); }
  catch { zone = 'Europe/Moscow'; }
  const instant = new Date();
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(instant);
  clock = new Intl.DateTimeFormat('ru-RU', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(instant);
  const previousDay = dateKey(TODAY);
  const followsToday = same(S.sel, TODAY);
  const anchorFor = date => S.cal === 'month' ? new Date(date.getFullYear(), date.getMonth(), 1) : monday(date);
  const showsCurrentPeriod = same(S.anchor, anchorFor(TODAY));
  const [year, month, day] = today.split('-').map(Number);
  TODAY.setFullYear(year, month - 1, day);
  if (first || followsToday) S.sel = TODAY;
  if (first || showsCurrentPeriod) S.anchor = anchorFor(TODAY);
  const previewClock = $('.status span');
  if (previewClock) previewClock.textContent = clock;
  return previousDay !== today;
}

function indexPlan() {
  days = new Map();
  S.done.clear();
  S.subs = {};
  TASKS.length = 0;
  NEAR.length = 0;
  TIX.length = 0;
  if (!state) return;

  const today = dateKey(TODAY);
  const projectIds = new Map(state.projects.map(project => [project.name, encodeURIComponent(project.id)]));
  for (const [kind, records] of [['task', state.tasks], ['event', state.events]]) {
    for (const record of records) {
      const offset = dateDistance(record.due);
      if (kind === 'task') TASKS.push({ id: encodeURIComponent(record.id), t: record.title, d: offset, done: record.done, p: projectIds.get(record.project) });
      if (offset === null) continue;
      const overdue = kind === 'task' && !record.done && offset < 0;
      const day = overdue ? today : record.due;
      const list = days.get(day) || [];
      const key = `${iso(fromIso(day))}-${list.length}`;
      list.push({ kind, record, overdue });
      days.set(day, list);
      if (kind === 'task') {
        if (record.done) S.done.add(key);
        if (record.checklist?.length) S.subs[key] = record.checklist.map(item => [item.text, item.done]);
      } else if (offset > 0 && offset <= 14) {
        NEAR.push({ d: offset, t: record.title, s: [validTime(record.time), record.description].filter(Boolean).join(' · '), k: 'ev', c: 'var(--a3)' });
      }
    }
  }
  NEAR.sort((a, b) => a.d - b.d);
  for (const ticket of state.saved.tickets) {
    const offset = dateDistance(ticket.eventDate);
    if (offset === null || offset < 0 || offset > 7) continue;
    TIX.push({ d: offset, t: ticket.title, tm: validTime(ticket.eventTime) || 'Весь день', pl: ticket.venue || ticket.carrier || '',
      seat: ticket.seat || '', ic: ticket.ticketType === 'train' ? 'train' : 'film', p: ['#f2a24b', '#7a2a12'], ticket });
  }
  TIX.sort((a, b) => a.d - b.d);
}

function schedulePlanClock() {
  clearTimeout(clockTimer);
  if (!state || document.hidden) return;
  clockTimer = setTimeout(tickPlanClock, 60_000 - (Date.now() % 60_000));
}

function tickPlanClock() {
  if (state && !document.hidden) {
    if (updateClock(state.timezone)) {
      clearTimeout(agendaTimer);
      indexPlan();
      adoptSaved(state, dateDistance, validTime, clock);
      window.glowMarkTabsDirty?.(['plan', 'saved']);
      repaintCurrent();
    } else if (curId() === 'plan') placeNow($('.screen[data-s="plan"]'), true);
  }
  schedulePlanClock();
}

function adopt(snapshot) {
  const previous = state;
  const wasCached = showingCachedPlan;
  showingCachedPlan = !!snapshot && runtime?.usingOfflineSnapshot === true;
  const selectedDate = dateKey(S.sel);
  const newDay = snapshot && updateClock(snapshot.timezone, !previous);
  const refreshingStart = showingStartData;
  showingStartData = !!snapshot && runtime?.refreshing && runtime.hasStartData;
  const isOptimistic = optimisticChanges.length > 0 || listQueue.pending;
  const nextJson = snapshot && !isOptimistic ? JSON.stringify(snapshot) : '';
  const same = previous && snapshot && !isOptimistic && !newDay && showingCachedPlan === wasCached &&
    !document.querySelector('.screen.on [data-notes-loading]') && nextJson === lastAdoptedJson;
  // A matching confirmation needs no second rebuild of the entire library.
  if (same) {
    state = snapshot;
    schedulePlanClock();
    if (!booting) root.dataset.glowPlan = 'ready';
    return;
  }
  clearTimeout(agendaTimer);
  state = snapshot;
  lastAdoptedJson = snapshot && !isOptimistic ? nextJson : '';
  window.glowMarkTabsDirty?.();
  indexPlan();
  schedulePlanClock();
  if (!state) {
    pendingWriteKey = null;
    adoptSaved(null);
    adoptFinance(null);
    clearPlanTicket();
    if (previous && sheetA.classList.contains('on')) closeAdd();
    if (previous) root.dataset.glowPlan = 'error';
    for (const id of ['plan', 'tasks', 'finance', 'projects', 'project', 'metrics', 'archive', ...libraryScreens]) {
      const screen = $('.screen[data-s="' + id + '"]');
      if (screen) {
        delete screen.dataset.glowPainted;
        screen.replaceChildren();
      }
    }
    return;
  }

  applyMoreLayout(state.settings);
  adoptSaved(state, dateDistance, validTime, clock);
  adoptFinance(state);
  if (!booting) root.dataset.glowPlan = 'ready';
  if (previous && curId() === 'savedCat' && S.cat === 'movies') {
    const shelf = $('.screen[data-s="savedCat"]');
    if (shelf.refreshMovieShelf) {
      if (JSON.stringify(previous.saved.movies) !== JSON.stringify(state.saved.movies)) {
        const sheet = $('#fsheet');
        if (sheet.classList.contains('on')) sheet.setAttribute('data-library-changed', '');
        else shelf.refreshMovieShelf();
      }
      return;
    }
  }
  if (previous && !newDay && curId() === 'plan' && showingCachedPlan === wasCached) updateVisibleAgenda(previous, selectedDate);
  else if (!practiceVisual && !previous && curId() === 'practice') {
    paint('practice');
    setHead('practice', 0);
  } else repaintCurrent();
}

function repaintCurrent() {
  const id = curId();
  if (!['plan', 'tasks', 'more', 'finance', 'projects', 'project', 'metrics', 'archive', 'settings', 'setp', 'saved', 'savedCat'].includes(id)) return;
  const screen = document.querySelector(`.screen[data-s="${id}"]`);
  const scroll = screen.scrollTop;
  paint(id);
  screen.dataset.glowPainted = '1';
  window.glowMarkTabClean?.(id);
  screen.scrollTop = scroll;
  setHead(id, 0);
}

const savedPages = { notes: ['notes','note'], lists: ['lists','list'], shop: ['lists','list'],
  links: ['links','link'], recipes: ['recipes','recipe'], movies: ['movies','movie'],
  goods: ['products','product'], places: ['addresses','place'], tickets: ['tickets','ticket'], cards: ['cards','card'] };

function openLegacy(params = {}) {
  const destination = new URL('../../classic.html', import.meta.url);
  destination.search = location.search;
  destination.hash = location.hash;
  for (const [name, value] of Object.entries(params)) {
    if (value == null) destination.searchParams.delete(name);
    else destination.searchParams.set(name, value);
  }
  location.assign(destination.href);
}

let pendingAndroidShare = '';
let forwardingAndroidShare = false;
async function openAndroidShare() {
  if (forwardingAndroidShare) return;
  pendingAndroidShare ||= window.SorokaAndroid?.takeShared?.() || '';
  if (!pendingAndroidShare) return;
  forwardingAndroidShare = true;
  try {
    const { stageAndroidShare } = await import('./glow-android-share.mjs');
    const id = await stageAndroidShare(pendingAndroidShare);
    pendingAndroidShare = '';
    openLegacy({ page: null, rid: null, open: null, share: id });
  } catch {
    toast('Не удалось открыть вложение');
  } finally {
    forwardingAndroidShare = false;
  }
}

function openPlannerDay(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !Number.isFinite(Date.parse(date))) return false;
  const selected = fromIso(date);
  if (dateKey(selected) !== date) return false;
  S.sel = selected;
  S.anchor = S.cal === 'month' ? new Date(selected.getFullYear(), selected.getMonth(), 1) : monday(selected);
  if (curId() === 'plan') repaintCurrent();
  else go('plan');
  return true;
}

function openRef(ref) {
  if (!/^[a-z]+:[1-9]\d{0,18}$/.test(ref || '')) return false;
  const [kind, id] = ref.split(':');
  const ticket = kind === 'event' && SAVED.find(item => item.id === 'ticket:' + id);
  const saved = ticket || SAVED.find(item => item.id === ref);
  if (saved) {
    openSavedRecord(saved.id);
    return true;
  }
  const collection = kind === 'task' ? state.tasks : kind === 'event' ? state.events : [];
  const record = collection.find(item => item.id === ref);
  if (record) {
    if (kind === 'event' && record.due) openPlannerDay(record.due);
    else go('tasks');
    openEntryForm(kind, record, 'edit');
    return true;
  }
  if (kind === 'metric') { openMetric(ref); return true; }
  if (kind === 'project') {
    const project = state.projects.find(row => row.id === ref);
    if (project) { S.proj = encodeURIComponent(project.id); go('project'); }
    else { go('projects'); toast('Проект недоступен'); }
    return true;
  }
  if (kind === 'goal') {
    const goal = state.finance.goals.find(row => row.id === ref && row.target > 0);
    S.ft = 'goals';
    S.fgo = goal?.id || null;
    go('finance');
    if (goal) $('.screen[data-s="finance"] .fng.open')?.scrollIntoView({ block: 'center' });
    else toast('Цель недоступна');
    return true;
  }
  // Individual finance links still need the full record editor.
  const legacyPages = { debt:'debts', payment:'payments', budget:'budgets', tx:'money' };
  if (!Object.hasOwn(legacyPages, kind)) return false;
  openLegacy({ page: legacyPages[kind], rid: id, open: null });
  return true;
}

function openInitialRoute() {
  const params = new URLSearchParams(location.search);
  if (showingCachedPlan) {
    openPlannerDay(params.get('date'));
    return;
  }
  const page = params.get('page');
  const rid = params.get('rid');
  const start = params.get('tgWebAppStartParam') || window.Telegram?.WebApp?.initDataUnsafe?.start_param;
  if (params.get('assistant') === '1') {
    if (assistant) { assistant.open(); return; }
    return openLegacy();
  }
  if (openRef(params.get('open'))) return;
  if (!page && /^note_[1-9]\d{0,18}$/.test(start || '')) {
    if (openRef('note:' + start.slice(5))) return;
  }
  if (page === 'notes' && params.get('create') === '1') { openSavedNote(); return; }
  if (page === 'tasks' && openPlannerDay(params.get('date'))) return;
  const tab = params.get('tab');
  if (tab === 'vault' || tab === 'docs') { go(tab); return; }
  if (Object.hasOwn(savedPages, page)) {
    const [category, kind] = savedPages[page];
    if (rid && openRef(kind + ':' + rid)) return;
    S.cat = category; go('savedCat'); return;
  }
  if (page === 'events' && rid && openRef('event:' + rid)) return;
  if (page === 'tasks' && rid && openRef('task:' + rid)) return;
  const financePages = { payments: ['bills', 'payment'], money: ['ops', 'tx'], goals: ['goals', 'goal'], debts: ['debts', 'debt'] };
  if (Object.hasOwn(financePages, page)) {
    const [section, kind] = financePages[page];
    if (rid && openRef(kind + ':' + rid)) return;
    S.ft = section; go('finance'); return;
  }
  if (page === 'metrics') { openMetric(/^[1-9]\d{0,18}$/.test(rid || '') ? 'metric:' + rid : null); return; }
  if (page === 'projects' && rid && openRef('project:' + rid)) return;
  if (['upcoming','inbox','overview','events','budgets'].includes(page)) return openLegacy();
  if (['plan','saved','more','tasks','finance','render','projects','archive','settings','pc','server','vpn','docs','plants','vault','sport','english','piano'].includes(page)) {
    go(page); return;
  }
  const savedStart = state?.settings.startPage;
  if (curId() === 'plan' && ['saved', 'finance', 'more'].includes(savedStart)) go(savedStart);
}

const selectedEntries = () => days.get(dateKey(S.sel)) || [];
const entryKey = ({ kind, record }) => `${kind}:${record.id}`;
const agendaEvent = ({ kind, record, overdue }) => [overdue ? '' : validTime(record.time), record.title,
  kind === 'task' ? record.project || record.description || '' : record.description || '', priorityColors[record.priority] || '--a3'];

function markAgendaRows(container, entries) {
  for (const row of $$('#agenda .ev', container)) {
    const entry = entries[Number(row.dataset.ev)];
    if (!entry) continue;
    row.dataset.planEntry = entryKey(entry);
    row.toggleAttribute('data-overdue', entry.overdue);
    if (entry.overdue) {
      const check = $('.chk', row);
      check.title = 'Просрочено';
      check.setAttribute('aria-label', `Выполнено: ${entry.record.title}. Просрочено.`);
    }
  }
}

function updateAgendaProgress(screen, entries) {
  const tasks = entries.filter(item => item.kind === 'task');
  const completed = tasks.filter(item => item.record.done).length;
  $('#agN', screen)?.setAttribute('aria-label', `Выполнено ${completed} из ${tasks.length}`);
  $('#agP', screen)?.style.setProperty('--p', tasks.length ? completed / tasks.length : 0);
  const count = $('#agD', screen);
  // События в счёт не входят, поэтому число подписано. Без дел подписи нет.
  if (count) count.textContent = tasks.length ? `Дела ${completed} из ${tasks.length}` : '';
}

const agendaPositions = agenda => new Map($$('[data-plan-entry]', agenda).map(row => [row, row.getBoundingClientRect().top]));

function animateAgendaShift(positions) {
  const shifts = [...positions].map(([row, top]) => [row, top - row.getBoundingClientRect().top]);
  for (const [row, dy] of shifts) {
    if (Math.abs(dy) <= 1) continue;
    const frames = Math.abs(dy) > 24 && row.classList.contains('ev')
      ? [
          { transform: `translateY(${dy}px) scale(1)` },
          { transform: `translateY(${dy * 0.42}px) scale(1.018)`, offset: 0.35 },
          { transform: 'translateY(0px) scale(1)' },
        ]
      : [{ transform: `translateY(${dy}px)` }, { transform: 'none' }];
    row.animate(frames, { duration: 580, easing: 'cubic-bezier(.19,1,.22,1)' });
  }
}

function moveAgendaRows(agenda, nextAgenda) {
  const rows = new Map($$('[data-plan-entry]', agenda).map(row => [row.dataset.planEntry, row]));
  const positions = agendaPositions(agenda);
  for (const nextRow of $$('.ev', nextAgenda)) {
    const row = rows.get(nextRow.dataset.planEntry);
    row.dataset.ev = nextRow.dataset.ev;
    row.classList.toggle('now', nextRow.classList.contains('now'));
    $('.ss', row).textContent = $('.ss', nextRow).textContent;
    agenda.append(row);
  }
  placeNow(agenda.parentElement);
  animateAgendaShift(positions);
}

function updateVisibleAgenda(previous, date) {
  const screen = $('.screen[data-s="plan"]');
  const body = $('#planBody', screen);
  if (!body || date !== dateKey(S.sel)) { repaintCurrent(); return; }

  const entries = selectedEntries();
  const byKey = new Map(entries.map(entry => [entryKey(entry), entry]));
  const oldTasks = new Map(previous.tasks.map(task => [String(task.id), task]));
  const confirmedTasks = new Map(state.tasks.map(record => [entryKey({ kind: 'task', record }), record]));
  let delay = 0;
  for (const row of $$('#agenda .ev', body)) {
    const task = confirmedTasks.get(row.dataset.planEntry);
    if (!task || !!task.done === row.classList.contains('done')) continue;
    const done = !!task.done;
    row.classList.toggle('done', done);
    row.classList.remove('open');
    row.setAttribute('aria-expanded', 'false');
    const button = $('.chk', row);
    button.classList.remove('ready');
    button.setAttribute('aria-label', `${done ? 'Вернуть' : 'Выполнено'}: ${task.title}`);
    if (done && !reduce) {
      row.classList.remove('now');
      const subtitle = $('.ss', row);
      subtitle.textContent = subtitle.textContent.replace(/^Сейчас · /, '');
      button.animate([{ boxShadow: '0 0 0 0 var(--c)' }, { boxShadow: '0 0 0 16px transparent' }],
        { duration: 650, easing: 'cubic-bezier(.19,1,.22,1)' });
      row.animate([{ background: 'color-mix(in srgb,var(--c) 22%,transparent)' }, { background: 'transparent' }],
        { duration: 900, easing: 'ease-out' });
    }
    if (!reduce) delay = Math.max(delay, done ? 380 : 60);
  }
  updateAgendaProgress(screen, entries);

  const render = () => {
    if (curId() !== 'plan' || $('#planBody', screen) !== body || dateKey(S.sel) !== date) return;
    const next = document.createElement('template');
    next.innerHTML = planBody();
    markAgendaRows(next.content, entries);
    placeNow(next.content);
    const expanded = $('#agenda .ev.open', body)?.dataset.planEntry;
    if (expanded) {
      const row = $$('#agenda .ev', next.content).find(item => item.dataset.planEntry === expanded);
      row?.classList.add('open');
      row?.setAttribute('aria-expanded', 'true');
    }

    const agenda = $('#agenda', body), nextAgenda = $('#agenda', next.content);
    if (agenda && nextAgenda) {
      const oldEvents = new Map(previous.events.map(event => [String(event.id), event]));
      const visibleRows = $$('.ev', agenda);
      const canMoveRows = delay && visibleRows.length === entries.length && visibleRows.every(row => {
        const entry = byKey.get(row.dataset.planEntry);
        if (!entry) return false;
        const { kind, record } = entry;
        const old = (kind === 'task' ? oldTasks : oldEvents).get(String(record.id));
        const display = agendaEvent(entry);
        return old?.due === date && agendaEvent({ kind, record: old }).every((value, i) => value === display[i])
          && JSON.stringify(old.checklist || []) === JSON.stringify(record.checklist || []);
      });
      if (canMoveRows) moveAgendaRows(agenda, nextAgenda);
      else if (reduce) agenda.innerHTML = nextAgenda.innerHTML;
      else flipSwap(agenda, nextAgenda.innerHTML, 'data-plan-entry');
    } else {
      $('.agc', body).replaceWith($('.agc', next.content));
    }
    // The appearance layer may have put its glass canvas inside the card. It is not content.
    const markup = node => {
      const copy = node?.cloneNode(true);
      copy?.querySelectorAll('.lg-pane').forEach(pane => pane.remove());
      return copy?.innerHTML;
    };
    for (const selector of ['.near', '.tix']) {
      const current = $(selector, body), nextPart = $(selector, next.content);
      if (markup(current) === nextPart?.innerHTML) continue;
      if (current && nextPart) current.replaceWith(nextPart);
      else if (current) current.remove();
      else if (nextPart) {
        const ticketStrip = selector === '.near' && $('.tix', body);
        if (ticketStrip) ticketStrip.before(nextPart);
        else body.append(nextPart);
      }
    }
    for (const day of $$('#days .day', screen)) {
      const dot = $('.dot', day);
      if (days.has(dateKey(fromIso(day.dataset.iso)))) {
        if (!dot) day.insertAdjacentHTML('beforeend', '<i class="dot"></i>');
      } else dot?.remove();
    }
    bindBody(screen);
    if (!reduce) {
      for (const row of $$('#agenda .ev.open', body)) {
        const task = byKey.get(row.dataset.planEntry)?.record;
        const oldChecklist = oldTasks.get(String(task?.id))?.checklist || [];
        const checklist = task?.checklist || [];
        for (const item of $$('.st-i', row)) {
          const index = Number(item.dataset.si), before = oldChecklist[index], after = checklist[index];
          if (!before && after) item.animate([{ opacity: 0, transform: 'translateY(-6px)', filter: 'blur(4px)' },
            { opacity: 1, transform: 'none', filter: 'none' }], { duration: 420, easing: 'cubic-bezier(.19,1,.22,1)' });
          else if (after?.done && !before?.done) $('.sbox', item).animate([{ boxShadow: '0 0 0 0 var(--c)' },
            { boxShadow: '0 0 0 10px transparent' }], { duration: 500, easing: 'cubic-bezier(.19,1,.22,1)' });
        }
      }
    }
  };
  if (delay) agendaTimer = setTimeout(render, delay);
  else render();
}

// Записи идут по очереди: нажатие во время сохранения ждёт своей очереди, а не теряется
// с «Сохранение ещё идёт» (быстрые отметки серий, задач, покупок). Изменение — функция,
// поэтому применяется к снимку, который вернул сервер после предыдущей записи.
let writeQueue = Promise.resolve(), queuedWrites = 0;
// Мгновенный отклик: изменение сразу показывается на копии серверного снимка, сохранение идёт
// следом. Пока очередь не пуста, каждый ответ сервера накрывается ещё не сохранёнными изменениями
// (иначе отметки мигали бы назад). Не сохранилось — экран возвращается к данным сервера.
const optimisticChanges = [];
const listQueue = createListQueue(localStorage);
function withOptimistic(snapshot) {
  if (!snapshot || !optimisticChanges.length && !listQueue.pending) return snapshot;
  const next = listQueue.apply(structuredClone(snapshot));
  for (const change of optimisticChanges) { try { change(next); } catch {} }
  return next;
}
function adoptServer() {
  const server = runtime?.getState();
  if (server) adopt(withOptimistic(server));
}
// A grocery tap edits one record. Keep the full reconciliation for the server reply.
function previewGroceryChange(change, id) {
  if (curId() !== 'list' || S.list !== rowId(id)) return false;
  const index = state.saved.lists.findIndex(row => row.id === id);
  const visible = LISTS.findIndex(list => list.id === S.list);
  if (index < 0 || visible < 0) return false;
  const lists = state.saved.lists.slice();
  lists[index] = structuredClone(lists[index]);
  const next = { ...state, saved: { ...state.saved, lists } };
  change(next);
  state = next;
  setLibrary(next);
  const model = listModel(lists[index]);
  LISTS[visible] = model;
  const card = SAVED.find(card => card.c === 'lists' && card.id === id);
  if (card) card.v = model.items.length ? model.items.filter(item => item.done).length / model.items.length : null;
  return true;
}
/* ── Списки без связи: правка сразу лежит в телефоне и отправляется, когда сервер доступен ── */
const listRetry = [3000, 10_000, 30_000, 60_000];
let listTimer = 0, listFails = 0, listRejects = 0, listFlush = null, reconnecting = null;
let afterReconnect = () => {};
function reconnect() {
  return reconnecting ??= runtime.load().then(() => { if (!showingCachedPlan) afterReconnect(); }).finally(() => { reconnecting = null; });
}
function editList(kind, id, change) {
  if (!runtime || !state || !listQueue.ready) return false;
  const record = (kind === 'notes' ? state.notes : state.saved.lists).find(row => row.id === id || row.id === runtime.resolveId(id));
  // Список, который ещё создаётся, получит номер от сервера — его пункты сохраняются вместе с ним.
  if (!record || record.id.startsWith('local:')) return false;
  const next = structuredClone(record);
  change(next);
  if (!listQueue.add(kind, record.id, record, next)) return false;
  const preview = snapshot => change(snapshot.saved.lists.find(row => row.id === record.id));
  if (kind !== 'lists' || !previewGroceryChange(preview, record.id)) adoptServer();
  scheduleLists();
  return true;
}
function scheduleLists(delay = 500) {
  clearTimeout(listTimer);
  listTimer = setTimeout(flushLists, delay);
}
function flushLists() {
  clearTimeout(listTimer);
  if (!runtime || !listQueue.pending) return;
  if (listFlush) return;
  listFlush = writeQueue.then(sendLists).catch(() => false).then(sent => {
    listFlush = null;
    if (sent) listFails = listRejects = 0;
    if (!listQueue.pending) return;
    if (sent) { scheduleLists(0); return; }
    if (!listFails++) toast('Список сохранён на телефоне, отправим при связи');
    scheduleLists(listRetry[Math.min(listFails, listRetry.length) - 1]);
  });
  writeQueue = listFlush;
}
async function sendLists() {
  await firstLoad?.catch(() => {});
  if (!runtime.getState() || runtime.usingOfflineSnapshot) await reconnect();
  // Сначала обычная запись, оставшаяся после обрыва: снимок сервера один на всех.
  if (runtime.hasPending && (runtime.hasPendingFinance || !await runtime.retry())) return false;
  const mark = listQueue.mark();
  const sent = await runtime.commit(next => { listQueue.apply(next); }, null, listMotion(), { queued: true, onConfirm: () => listQueue.settle(mark) });
  if (!sent && runtime.phase === 'rejected' && ++listRejects >= 5) {
    listRejects = 0;
    listQueue.settle(mark);
    adoptServer();
    toast('Сервер не принял правку списка');
    return true;
  }
  return sent;
}
/* ── Общий список продуктов: пока он открыт, правки второго человека появляются сами ── */
let sharedHost = null, sharedTimer = 0, sharedAsking = false, sharedSeen = '', touching = false;
const sharedList = () => {
  const list = !document.hidden && curId() === 'list' && LISTS.find(item => item.id === S.list);
  return list && list.type === 'grocery' ? list : null;
};
const itemsJson = items => JSON.stringify(items.map(({ image, ...item }) => item));
function watchSharedList(delay = 0) {
  clearTimeout(sharedTimer);
  if (sharedList()) sharedTimer = setTimeout(askSharedList, delay);
}
async function askSharedList() {
  if (sharedAsking) return;
  sharedAsking = true;
  let next = 5000;
  try {
    // Своя правка ещё в пути или палец на экране: чужую покажем следующим заходом.
    if (!sharedList() || showingCachedPlan || runtime.refreshing || listQueue.pending || queuedWrites || touching) { next = 2000; return; }
    if (!sharedHost?.isCurrent()) sharedHost = await getModuleHost('groceries');
    const answer = await sharedHost.request('state');
    if (answer?.shared !== true) { next = 60_000; return; }
    const seen = itemsJson(answer.items), record = state?.saved.lists.find(row => row.id === answer.id);
    if (!record || seen === sharedSeen || seen === itemsJson(record.items) || listQueue.pending || queuedWrites || touching) return;
    const load = writeQueue.then(() => runtime.load());
    writeQueue = load.catch(() => false);
    await load;
    sharedSeen = seen;
    const screen = $('.screen[data-s="list"]');
    if (sharedList() && !$('#lbody [contenteditable="true"], #lbody input:focus', screen)) lFlip(screen);
  } catch { next = 30_000; }
  finally { sharedAsking = false; watchSharedList(next); }
}
// Avoid decoding a full server snapshot in the middle of the short shelf transition.
function listMotion() {
  const settled = !document.hidden && curId() === 'list'
    ? $('#lbody')?.getAnimations({ subtree: true }).filter(animation => {
        const node = animation.effect?.target;
        return node?.matches('.gt,.lgrp') && animation.playState === 'running';
      }) : null;
  return settled?.length ? Promise.race([
    Promise.allSettled(settled.map(animation => animation.finished)),
    new Promise(resolve => setTimeout(resolve, 380))
  ]) : null;
}
async function write(change, key = null, groceryId = null) {
  if (!runtime || !state) return false;
  if (showingCachedPlan) { toast('Для сохранения нужна связь'); return false; }
  queuedWrites++;
  busy = true;
  const optimistic = typeof change === 'function' && !key ? change : null;
  if (optimistic) {
    optimisticChanges.push(optimistic);
    if (!groceryId || !previewGroceryChange(optimistic, groceryId)) adoptServer();
  }
  // Let the local state and pressed tile paint before preparing the durable edit.
  const ready = groceryId && !document.hidden ? new Promise(resolve => {
    const fallback = setTimeout(resolve, 70);
    requestAnimationFrame(() => setTimeout(() => { clearTimeout(fallback); resolve(); }, 0));
  }) : null;
  const epoch = runtime.generation;
  const run = writeQueue.then(async () => {
    if (ready) await ready;
    if (runtime.generation !== epoch) return false;
    return writeNow(change, key, groceryId);
  });
  writeQueue = run.catch(() => false);
  try { return await run; } finally {
    if (optimistic) { optimisticChanges.splice(optimisticChanges.indexOf(optimistic), 1); adoptServer(); }
    if (--queuedWrites === 0) busy = false;
  }
}
async function writeNow(change, key, groceryId) {
  if (!runtime || !state) return false;
  const retryOnly = key === 'recover-pending' || key === 'recover' && runtime.hasPendingFinance;
  const matched = key !== null && key === pendingWriteKey;
  // Деньги повторяет только сам человек. Остальное незавершённое досылается вместе с новой правкой.
  if (runtime.hasPendingFinance && !matched && !retryOnly) {
    toast('Сначала повтори незавершённую операцию в Финансах');
    return false;
  }
  if (retryOnly && !runtime.hasPending) return false;
  try {
    const retrySame = retryOnly || matched && runtime.hasPendingFinance;
    const motionDone = groceryId ? listMotion() : null;
    const unfinished = runtime.hasPending;
    let ok = await (unfinished ? runtime.retry(retrySame ? undefined : change) :
      runtime.commit(change, groceryId, motionDone));
    // Прежняя запись закрыта, а новая поверх неё не легла: сохраняем новую отдельно.
    if (!ok && unfinished && !retrySame && change && !runtime.hasPending) ok = await runtime.commit(change);
    pendingWriteKey = runtime.hasPending ? retryOnly ? pendingWriteKey : key : null;
    if (!ok) toast(runtime.hasPending ? 'Связь прервалась. Повтори сохранение' : 'Сервер не подтвердил сохранение');
    return ok;
  } catch {
    toast('Не удалось сохранить');
    return false;
  }
}

function updateTask(id, edit) {
  return updateEntry('task', id, edit);
}

function updateEntry(kind, id, edit) {
  return write(next => {
    const entry = (kind === 'event' ? next.events : next.tasks).find(item => String(item.id) === String(id));
    if (entry) edit(entry);
  });
}

function bindEntryActions(row, kind, record) {
  const move = $('[data-act="move"]', row);
  move.onclick = event => { event.stopPropagation(); openEntryForm(kind, record, 'move'); };
  const action = $('[data-act="remind"]', row);
  if (kind === 'task') {
    action.textContent = 'Изменить';
    action.onclick = event => { event.stopPropagation(); openEntryForm(kind, record, 'edit'); };
    return;
  }
  const active = record.remindBefore === '15m';
  action.textContent = active ? 'Убрать напоминание' : 'За 15 мин';
  action.setAttribute('aria-pressed', String(active));
  action.onclick = async event => {
    event.stopPropagation();
    if (!active && !validTime(record.time)) { toast('Укажи время события'); return; }
    if (await updateEntry(kind, record.id, current => { current.remindBefore = active ? 'none' : '15m'; })) {
      toast(active ? 'Напоминание отключено' : 'Напоминание за 15 минут сохранено');
    }
  };
}

evs = date => (days.get(dateKey(date)) || []).map(agendaEvent);
nearHTML = () => {
  const html = demoNearHTML();
  return html.replace('<div class="glass near"></div>', '').replace('<div class="tix"></div>', '');
};
// The live marker owns the highlight as well as its position so the two stay in sync on a clock tick.
nowIndex = () => -1;
placeNow = (screen, animate = false) => {
  const agenda = $('#agenda', screen);
  if (!agenda) return;
  const current = $('.nowl', agenda);
  const rows = $$('.ev', agenda);
  if (!same(S.sel, TODAY) || !rows.length) { current?.remove(); return; }
  const timed = rows.filter(row => !row.classList.contains('done') && validTime(row.dataset.t));
  const after = timed.filter(row => row.dataset.t <= clock).at(-1);
  const before = timed.find(row => row.dataset.t > clock);
  const lower = after ? minutesOfDay(after.dataset.t) : 0;
  const upper = before ? minutesOfDay(before.dataset.t) : 1440;
  const progress = Math.max(0, Math.min(1, (minutesOfDay(clock) - lower) / (upper - lower)));
  const line = current || document.createElement('div');
  if (!current) {
    line.className = 'nowl';
    line.dataset.planEntry = 'now';
    line.innerHTML = '<div class="nowl-marker"><i></i><span></span><b></b></div>';
  }
  const label = $('span', line);
  if (label.textContent !== clock) label.textContent = clock;
  line.style.setProperty('--now-progress', String(progress));

  const placed = after ? after.nextElementSibling === line : line.nextElementSibling === rows[0];
  if (!placed) {
    const positions = animate && current && !reduce && !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? agendaPositions(agenda) : null;
    agenda.insertBefore(line, after ? after.nextElementSibling : rows[0]);
    if (positions) animateAgendaShift(positions);
  }
  const previous = $('.ev.now', agenda);
  const happening = timed.find(row => row.dataset.t === clock);
  if (previous !== happening) {
    if (previous) {
      previous.classList.remove('now');
      const subtitle = $('.ss', previous);
      subtitle.textContent = subtitle.textContent.replace(/^Сейчас · /, '');
    }
    if (happening) {
      happening.classList.add('now');
      const subtitle = $('.ss', happening);
      subtitle.textContent = 'Сейчас · ' + subtitle.textContent;
    }
  }
};

const PLAN_DROP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c3.8 4.3 6 7.3 6 10.3a6 6 0 0 1-12 0c0-3 2.2-6 6-10.3Z"/></svg>';

function renderPlanPlants(screen) {
  const agc = $('.agc', screen);
  if (!agc) return;
  const due = same(S.sel, TODAY) && plants ? plants.dueToday() : [];
  // Данные обновляются чаще, чем меняется список: без перемен строки и монстрик остаются на месте.
  const shown = JSON.stringify(due);
  if (due.length && agc.plantsShown === shown && $('.agc-plant-buddy', agc) && $('.ag-plant', agc)) return;
  agc.plantsShown = shown;
  for (const old of $$('.ag-plant, .agc-plant-buddy', agc)) old.remove();
  const synthList = $('.ag-plant-list', agc);
  if (synthList && !$('.ev', synthList)) synthList.remove();
  agc.classList.remove('has-plant-buddy', 'one-plant');

  if (!due.length) return;

  let agenda = $('#agenda', agc);
  if (!agenda) {
    agenda = document.createElement('div');
    agenda.className = 'list ag-plant-list';
    agenda.id = 'agenda';
    agenda.innerHTML = '<i class="rail"></i>';
    agc.append(agenda);
  }

  const visible = due.length > 3 ? due.slice(0, 2) : due;
  const extra = due.length - visible.length;
  const rowsHtml = visible.map(item => `
    <button type="button" class="ag-plant${item.urgent ? ' urgent' : ''}" data-plan-plant="${esc2(item.id)}">
      <span class="ag-pchk" aria-hidden="true">${PLAN_DROP_SVG}</span>
      <span class="ag-ptag">${item.urgent ? 'Пора' : 'Уход'}</span>
      <span class="ag-ptxt"><b>${esc2(item.title)}</b><small>${esc2(item.subtitle)}</small></span>
    </button>`).join('') + (extra > 0 ? `
    <button type="button" class="ag-plant urgent" data-plan-plant="__all__">
      <span class="ag-pchk" aria-hidden="true">${PLAN_DROP_SVG}</span>
      <span class="ag-ptag">Ещё</span>
      <span class="ag-ptxt"><b>Ещё ${extra} ${fnPl(extra, 'растение', 'растения', 'растений')}</b><small>Открыть все растения</small></span>
    </button>` : '');
  agenda.insertAdjacentHTML('beforeend', rowsHtml);

  const lead = due[0];
  agc.insertAdjacentHTML('beforeend', `
    <button type="button" class="agc-plant-buddy${lead.urgent ? ' urgent' : ''}" data-plan-plant="${esc2(lead.id)}" aria-label="${esc2(lead.title)}">
      <img src="${esc2(lead.img)}" alt="" draggable="false" decoding="async">
      ${due.length > 1 ? `<span class="agc-plant-more" aria-hidden="true">+${due.length - 1}</span>` : ''}
    </button>`);
  agc.classList.add('has-plant-buddy');
  if (visible.length + (extra > 0 ? 1 : 0) === 1) agc.classList.add('one-plant');

  for (const button of $$('[data-plan-plant]', agc)) {
    button.onclick = event => {
      event.stopPropagation();
      const target = button.dataset.planPlant;
      if (target === '__all__') go('plants');
      else plants.open(target, { fromPlan: true });
    };
  }
}

bindBody = screen => {
  demoBindBody(screen);
  for (const button of $$('[data-tk]', screen)) {
    button.onclick = event => {
      const row = TIX[button.dataset.tk];
      if (!row?.ticket) return;
      event.stopPropagation();
      showPlanTicket(row, button);
    };
  }
  const entries = selectedEntries();
  markAgendaRows(screen, entries);
  updateAgendaProgress(screen, entries);
  for (const row of $$('#agenda .ev', screen)) {
    const item = entries[Number(row.dataset.ev)];
    if (!item) continue;
    const { kind, record } = item;
    const check = $('.chk', row);
    const input = $('.st-in', row);
    const list = $('.subs', row);
    check.disabled = kind === 'event';
    input.disabled = kind === 'event';
    check.classList.toggle('ready', kind === 'task' && !item.overdue && !record.done && !!record.checklist?.length && record.checklist.every(item => item.done));
    check.onclick = event => {
      event.stopPropagation();
      const current = state?.tasks.find(task => task.id === record.id);
      if (kind === 'task' && current) void updateTask(record.id, task => { task.done = !current.done; });
    };
    list.onclick = event => {
      const button = event.target.closest('.sbox');
      if (kind !== 'task' || !button) return;
      event.stopPropagation();
      const index = Number(button.closest('[data-si]').dataset.si);
      const previous = record.checklist?.[index];
      if (!previous) return;
      void updateTask(record.id, task => {
        const item = task.checklist?.[index];
        if (item?.text === previous.text) item.done = !previous.done;
      });
    };
    input.onkeydown = event => {
      if (event.key !== 'Enter' || kind !== 'task') return;
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      void updateTask(record.id, task => { (task.checklist ||= []).push({ text, done: false }); });
    };
    bindEntryActions(row, kind, record);
  }
  renderPlanPlants(screen);
};

bindTaskList = (screen, box, rebuild) => {
  if (box.id !== 'tgs') return demoBindTaskList(screen, box, rebuild);
  for (const label of $$('[data-task] .tb', box)) {
    label.setAttribute('role', 'button');
    label.tabIndex = 0;
    label.onkeydown = event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      label.click();
    };
  }
  box.onclick = event => {
    const button = event.target.closest('[data-tchk], .tb');
    if (!button) return;
    const id = decodeURIComponent(button.closest('[data-task]').dataset.task);
    const record = state?.tasks.find(task => String(task.id) === id);
    if (!record) return;
    if (button.matches('[data-tchk]')) void updateTask(id, task => { task.done = !record.done; });
    else openEntryForm('task', record, 'edit');
  };
};

function resetForm() {
  formId = null;
  entryForm = null;
  projectForAdd = '';
  aTitle.readOnly = false;
  aSub.disabled = false;
  $('#aColor').inert = false;
  aSave.textContent = 'Добавить';
}

openAdd = () => {
  if (!state) { toast('Открой Flow в приложении или Telegram'); return; }
  if (showingCachedPlan) { toast('Для сохранения нужна связь'); return; }
  resetForm();
  demoOpenAdd();
};

function openEntryForm(kind, record, mode) {
  if (busy || !state) return;
  if (showingCachedPlan) { toast('Для изменения нужна связь'); return; }
  resetForm();
  entryForm = { kind, record, mode };
  aTitle.value = record.title;
  aTitle.readOnly = mode === 'move';
  aSub.value = '';
  aSub.disabled = true;
  $('#aColor').inert = mode === 'move';
  aSave.textContent = mode === 'move' ? 'Перенести' : 'Сохранить';
  aSave.disabled = false;
  A.date = record.due ? fromIso(record.due) : null;
  A.time = validTime(record.time) || '—';
  A.color = priorityColors[record.priority] || '--a3';
  A.subs = [];
  const date = A.date || TODAY;
  A.pm = new Date(date.getFullYear(), date.getMonth(), 1);
  A.pick = mode === 'move' ? 'date' : null;
  aChips();
  renderPick();
  sheetA.style.transform = '';
  sheetA.classList.add('on');
  sheetA.setAttribute('aria-hidden', 'false');
  ascrim.classList.add('on');
}

aSave.onclick = async () => {
  const title = aTitle.value.trim();
  if (!title || busy || !state) return;
  const form = entryForm;
  const id = formId ??= form?.record.id || crypto.randomUUID();
  const due = A.date ? dateKey(A.date) : '';
  const time = due ? validTime(A.time) : '';
  if (form?.kind === 'event' && !due) { toast('У события должна быть дата'); return; }
  aSave.disabled = true;
  if (form) {
    const ok = await updateEntry(form.kind, id, current => {
      current.due = due;
      current.time = time;
      if (form.mode === 'edit') {
        current.title = title;
        current.priority = colorPriorities[A.color] || 'medium';
      }
    });
    if (formId === id) {
      aSave.disabled = false;
      if (ok) { closeAdd(); toast(form.mode === 'move' ? 'Срок изменён' : 'Дело сохранено'); }
    }
    return;
  }
  const draft = { id, title, due, time, repeat: 'none',
    priority: colorPriorities[A.color] || 'medium', project: projectForAdd, description: '', done: false,
    checklist: A.subs.map(text => ({ text, done: false })) };
  try {
    const ok = await write(next => {
      const existing = next.tasks.find(task => task.id === id);
      if (existing) Object.assign(existing, draft);
      else next.tasks.push(draft);
    });
    if (ok && formId === id) { closeAdd(); toast('Дело добавлено'); }
  } finally {
    if (formId === id) aSave.disabled = !aTitle.value.trim();
  }
};

try {
  if (!window.Telegram?.WebApp && !window.SorokaAndroid) {
    await new Promise((resolve, reject) => {
      const sdk = document.createElement('script');
      sdk.src = new URL('./telegram-web-app.js', import.meta.url).href;
      sdk.onload = resolve;
      sdk.onerror = reject;
      document.head.append(sdk);
    });
  }
  if (root.dataset.glowRelease === 'true') connectGlowWeb({
    state: () => ({ tab: S.tab, sub: S.sub }), openTab: tab => goTab(tab),
  });
  runtime = await openPlannerRuntime({ onState: snapshot => adopt(withOptimistic(snapshot)), snapshotCache: createPlannerOfflineCache(localStorage),
    onIdentity: (owner, scope) => listQueue.open(owner, scope),
    isOffline: () => navigator.onLine === false || root.hasAttribute('data-flow-offline-shell') });
  const originalPlan = R.plan;
  R.plan = () => (showingCachedPlan ? '<div class="sylab" role="status" data-plan-offline>Без сети · План для просмотра</div>' : '') + originalPlan();
  const originalSaved = R.saved;
  R.saved = () => (showingCachedPlan ? `<div class="sylab" role="status">Без сети · Доступны ${runtime.hasStartData ? 'списки, заметки и билеты' : 'списки и билеты'}</div>` : '') + originalSaved();
  const navigate = go;
  let modules;
  let practiceReady = false;
  let navigationSequence = 0;
  go = id => {
    const request = ++navigationSequence;
    // Older installations only have a Plan. The library shell and a blank
    // editor are usable even on that first upgrade, before notes arrive.
    const localRoute = id === 'plan' || id === 'tasks' || id === 'saved' || id === 'note' ||
      (id === 'savedCat' && S.cat === 'notes');
    if (runtime.refreshing && !runtime.hasStartData && !localRoute) {
      toast('Загружаем раздел…');
      return firstLoad.then(() => { if (request === navigationSequence) go(id); }, () => {});
    }
    const kept = ['plan', 'tasks', 'saved', 'list'].includes(id) || id === 'savedCat' && ['lists', 'tickets'].includes(S.cat);
    if (showingCachedPlan && !(runtime.hasStartData && localRoute) && !kept) { toast('Раздел доступен при подключении'); return; }
    if (booting === false && root.dataset.glowRelease === 'true' && practiceRoutes.has(id) && !practiceReady) {
      return loadOnlineModules().then(() => {
        if (request !== navigationSequence || showingCachedPlan) return;
        if (practiceReady) navigate(id);
        else toast('Не удалось открыть Занятия');
      });
    }
    const opened = navigate(id);
    if (id === 'list') watchSharedList(300);
    return opened;
  };
  connectNoteWrites(write, id => runtime.resolveId(id), {
    loading: () => runtime.refreshing && !runtime.hasStartData,
    refresh: () => runtime.refreshing ? firstLoad : null,
  });
  connectLibrary(write, id => runtime.resolveId(id), editList);
  connectFinance(write, (ids, apply) => runtime.incomeSplit(ids, apply), id => runtime.resolveId(id), () => runtime.hasPendingFinance);
  openMetric = connectMetrics(() => state, write, () => dateKey(TODAY));
  connectMoreRecords({ snapshot: () => state, write, resolve: id => runtime.resolveId(id),
    editEntry: (kind, record) => openEntryForm(kind, record, 'edit'),
    addProjectTask: name => { if (name) { openAdd(); projectForAdd = name; } } });
  const secure = connectMoreSecure();
  const pc = connectMorePc();
  const connections = connectMoreConnections();
  plants = connectPlants();
  plants.subscribe(() => {
    const planScreen = $('.screen[data-s="plan"]');
    if (planScreen) renderPlanPlants(planScreen);
    window.glowMarkTabsDirty?.(['plan']);
  });
  connectMoreSettings({ snapshot: () => state, write, refresh: () => runtime.load(),
    hasPending: () => runtime.hasPending, retryPending: () => write(null, 'recover-pending'), secure, pc });
  const originalMore = R.more;
  R.more = () => {
    const template = document.createElement('template');
    template.innerHTML = originalMore();
    const projects = template.content.querySelector('[data-go="projects"]');
    projects?.insertAdjacentHTML('afterend', goRows([['plants', 'leaf', 'Растения', plants.status()], ['metrics', 'list', 'Показатели', 'Личные измерения']]));
    const subtitles = {
      projects: state ? counted(state.projects.filter(project => project.status === 'Активен').length, 'активный', 'активных', 'активных') : 'Проекты Flow',
      docs: 'Под замком',
      vault: 'Под замком',
      archive: state ? 'В корзине: ' + state.trash.length : 'История записей',
      pc: pc.status(),
      server: connections.status('server'),
      vpn: connections.status('vpn'),
    };
    for (const [id, title] of Object.entries(subtitles)) {
      const label = $(`[data-go="${id}"] small`, template.content);
      if (label) label.textContent = title;
    }
    return template.innerHTML;
  };
  async function connectAssistant() {
    const { connectGlowAssistant } = await import('./glow-assistant.mjs');
    assistant = connectGlowAssistant({
      navigationReady: () => !booting, openNote: openSavedNote, openRecord: openRef, openDocument: secure.openDocument, openLegacy,
      upcoming: () => (state?.events || []).filter(record => {
        const offset = dateDistance(record.due);
        const time = validTime(record.time);
        return !record.done && offset !== null && (offset > 0 || offset === 0 && (!time || time >= clock));
      }).sort((a, b) => a.due.localeCompare(b.due) || validTime(a.time).localeCompare(validTime(b.time)))
        .slice(0, 2).map(record => ({ id: record.id, title: record.title, time: validTime(record.time) || '—',
          date: dateDistance(record.due) === 0 ? 'Сегодня' : dateDistance(record.due) === 1 ? 'Завтра' : record.due.slice(8) + '.' + record.due.slice(5, 7) })),
    });
  }
  const release = root.dataset.glowRelease === 'true';
  const assistantReady = release ? connectAssistant().catch(error => {
    console.warn('Ассистент Glow не загрузился', error);
  }) : undefined;

  async function connectOnlineModules() {
    if (!practiceVisual) {
      const { connectGlowPractice } = await import('./glow-practice.mjs');
      connectGlowPractice();
    } else if (root.dataset.glowSport === 'connected') {
      if (root.dataset.glowRelease !== 'true') {
        const { connectPrototypeSport } = await import('./glow-prototype-sport.mjs');
        connectPrototypeSport();
      } else {
        const [{ connectPrototypeSport }, { connectGlowPractice }] = await Promise.all([
          import('./glow-prototype-sport.mjs'), import('./glow-practice.mjs'),
        ]);
        connectPrototypeSport();
        connectGlowPractice({ prototypeSport: true });
      }
    }
    practiceReady = true;
  }
  const loadOnlineModules = () => modules ??= connectOnlineModules().catch(() => { modules = null; });
  // Быстрый запуск: последний серверный План этого аккаунта из кэша телефона показывается сразу,
  // свежий снимок приходит следом и заменяет его (обычное обновление данных).
  let showEarly;
  const early = new Promise(resolve => { showEarly = resolve; });
  firstLoad = runtime.load({ early: () => showEarly() });
  firstLoad.catch(() => { if (!runtime.getState()) toast('Не удалось загрузить План'); });
  await Promise.race([firstLoad, early]);
  document.addEventListener('visibilitychange', tickPlanClock);
  window.addEventListener('flow:resume', tickPlanClock);
  const params = new URLSearchParams(location.search);
  if (!showingCachedPlan) {
    connectRender();
    if (!release || practiceRoutes.has(params.get('page'))) {
      await loadOnlineModules();
      if (release && !practiceReady) throw Error('glow_practice_unavailable');
    }
  }
  afterReconnect = () => { connectRender(); void loadOnlineModules(); };
  window.addEventListener('online', () => {
    if (showingCachedPlan) void reconnect().catch(() => {}).then(flushLists);
    else flushLists();
  });
  // Свернули приложение — отправить сразу; вернулись — проверить, не осталось ли неотправленного.
  document.addEventListener('visibilitychange', flushLists);
  window.addEventListener('flow:resume', flushLists);
  document.addEventListener('visibilitychange', () => watchSharedList());
  for (const [event, down] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]])
    document.addEventListener(event, () => { touching = down; }, { capture: true, passive: true });
  void firstLoad.catch(() => {}).then(flushLists);
  if (release) {
    window.sorokaOpenRef = openRef;
    window.sorokaOpenNote = id => openRef(id);
    window.sorokaCreateNote = () => { openSavedNote(); return true; };
    window.sorokaOpenPC = () => { go('pc'); return true; };
    window.sorokaOpenPlannerDay = openPlannerDay;
    window.addEventListener('soroka-shared', openAndroidShare);
    void openAndroidShare();
  }
  if (params.get('assistant') === '1') await assistantReady;
  // Notes already present on this device can open from the widget during refresh.
  const page = params.get('page');
  const start = params.get('tgWebAppStartParam') || window.Telegram?.WebApp?.initDataUnsafe?.start_param;
  const noteRef = page === 'notes' && params.get('rid') ? 'note:' + params.get('rid')
    : /^note_\d+$/.test(start || '') ? 'note:' + start.slice(5) : params.get('open');
  const quickNote = noteRef?.startsWith('note:') && state.notes.some(note => note.id === noteRef && !note.packing);
  const localPage = !noteRef && !start && !params.get('rid') && ['notes','saved','tasks','plan'].includes(page);
  if (runtime.refreshing && !quickNote && !localPage && (page || params.get('rid') || start || noteRef)) {
    await firstLoad.catch(() => {});
  }
  openInitialRoute();
  booting = false;
  root.dataset.glowPlan = 'ready';
  if (!showingCachedPlan) plants.preload();
  void assistantReady?.then(() => assistant?.ready());
  if (!showingCachedPlan) setTimeout(() => { if (!showingCachedPlan) void loadOnlineModules(); }, 600);
} catch (error) {
  root.dataset.glowPlan = 'error';
  if (!root.dataset.flowRedirect && window.SorokaAndroid?.assistantPopup?.() !== true) {
    toast(error?.message === 'planner_authorization_required' ? 'Открой Flow в приложении или Telegram' : 'Не удалось загрузить План');
  }
}
