/*
 * «Спорт» — WooSport внутри Flow.
 *
 * Расчёты (таймеры, программы, цели, замеры, привычки, счётчики, импорт плана)
 * — это код WooSport, собранный в sport-core.js (window.SportCore); здесь только
 * экраны в стиле Flow и синхронизация. Состояние — один объект, как в WooSport:
 * правка меняет его на месте (интерфейс отзывается сразу), а на сервер уходит
 * разница путями (stateChanges), которую сервер накладывает на свежую строку —
 * правка с телефона и кнопка «✓ Душ» в Telegram не затирают друг друга.
 *
 * Файлы: sport.js — данные, «Сегодня», привычки, счётчики, подъём, календарь;
 * sport-train.js — тренировка, таймеры и полноэкранный режим; sport-more.js —
 * цели, профиль, замеры, инвентарь, история, настройки, импорт программ.
 * Без моста (window.sorokaSport) — демо WooSport, данные не сохраняются.
 */

const SP = () => window.SportCore;
const SP_ACTIONS = {};
const SP_FORMS = {};
const SP_SHEETS = {};

function spCall(op, args = {}) {
  if (typeof window.sorokaSport === "function") return window.sorokaSport(op, args);
  return Promise.resolve(spDemo(op, args));
}
function spDemo(op, args) {
  const C = SP();
  if (op === "load") {
    const day = C.DEMO_PROGRAM_DAY;
    return { state: C.createDemoState(), catalog: {}, startedOn: C.offsetDateKey(C.todayKey(), 1 - day), updatedAt: "", demo: true };
  }
  if (op === "import") {
    const merged = C.mergeCatalog(spState().catalog, C.parsePlan(args.json));
    return { ...merged, catalog: merged.catalog };
  }
  return { ok: true };
}

function spState() {
  ui.sp ||= { tab: "today", state: null, catalog: {}, planDays: [], startedOn: null, date: null, weekStart: null, kind: "main", sheet: null, pending: spReadPending(), open: {}, wakeAsked: false };
  return ui.sp;
}
const spEsc = value => esc(value ?? "");
const spPlural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
const spDateLong = date => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
const spDateShort = date => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)).replace(".", "");

// ------------------------------------------------------------ загрузка и запись

function spReady() { const s = spState(); return Boolean(SP() && s.state); }
function spPracticeStatus() {
  const s=spState(),C=SP();
  if(!C)return{status:'unknown'};
  if(!s.state){if(!s.practiceRead&&!s.loading&&!s.error)spLoad(true);return{status:'unknown'};}
  if(s.loading||s.error)return{status:'unknown'};
  const workout=C.selectedOption(spOptions().visible,C.todayKey(),'main',s.state);
  return{date:C.todayKey(),status:!workout?'rest':C.optionCompletion(workout,s.state)===100?'done':'pending'};
}
function spLoad(readOnly=false) {
  const runtime = window.flowSportRuntime, lease = runtime?.capture();
  if (runtime && !lease) return runtime.prepare().then(() => spLoad(readOnly)).catch(error => {
    if(error.message==="sport_owner_changed"||runtime.capture())return;
    const s = spState(), message = "Откройте Flow в своём аккаунте.";
    if (s.error === message) return;
    s.error = message; spRerender(true);
  });
  const current = () => window.flowSportRuntime===runtime && (!runtime || runtime.current(lease));
  const s = spState();
  if (s.loading || s.error || !SP() || readOnly&&s.practiceRead) return;
  s.loading = true;
  if(readOnly)s.practiceRead=true;else s.practicePreview=false;
  const accept = answer => {
    if (!current()) return;
    if (!answer || answer.error) throw new Error(answer?.error || "load");
    if(readOnly&&!answer.state)return;
    const C = SP();
    s.state = C.applyStateChanges(answer.state || {}, s.pending);
    for (const key of ["notes", "tests", "checks", "showers", "readiness"]) s.state[key] ||= {};
    s.catalog = answer.catalog || {};
    s.startedOn = answer.startedOn;
    s.demo = Boolean(answer.demo);
    s.planDays = s.demo ? C.DEMO_PLAN_DAYS : [];
    s.practicePreview=readOnly;
    if(!readOnly)C.setTimerIdentity(runtime ? lease.scope : "owner");
    spZone();
    if (s.scheduleDay && s.date === s.scheduleDay) s.date = C.todayKey();
    s.scheduleDay = C.todayKey();
    s.date ||= C.todayKey();
    s.weekStart ||= C.startOfWeekKey(s.date);
    s.error = "";
    runtime?.loaded(s, readOnly, answer.offline);
    if (!readOnly&&s.pending.length) spFlush().catch(() => {});
    // Первый вход в раздел заводит настройки уведомлений (как в WooSport):
    // с ними сервер начинает напоминать о душе, подъёме и тренировке.
    if (!readOnly&&!s.state.notificationSettings) {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Moscow";
      spUpdate(prev => ({ ...prev, notificationSettings: C.notificationSettings({ timeZone: zone }) })).catch(() => {});
    }
  };
  return spCall(readOnly?"peek":"load").then(accept).catch(error => {
    if(!current())return;
    const cached=!readOnly&&runtime?.recover();
    if(cached){accept(cached);s.saveError="Нет связи. Покажу сохранённое.";return;}
    if(!readOnly){
      s.error = !navigator.onLine
        ? "Нет связи. Сохранённых данных на устройстве нет."
        : "Сервер не ответил.";
      console.warn(error);
    }
  })
    .finally(() => { if(current()){s.loading = false; spRerender(true);} });
}
function spZone() {
  const C = SP(), s = spState();
  C.setCalendarTimeZone(C.notificationSettings(s.state?.notificationSettings).timeZone);
}

const SP_PENDING_KEY = "flow.sport.pending.v1";
let spFlushing = null, spInFlight = [], spRetryTimer = null, spRevision = 0;
function spPendingKey() { return window.flowSportRuntime ? window.flowSportRuntime.storageKey("outbox") : SP_PENDING_KEY; }
function spReadPending() { try { const v = JSON.parse(localStorage.getItem(spPendingKey()) || "[]"); return Array.isArray(v) ? v : []; } catch (_) { return []; } }
function spPersistPending() { localStorage.setItem(spPendingKey(), JSON.stringify([...spInFlight, ...spState().pending])); }
function spResetOwner() { clearTimeout(spRetryTimer); spRetryTimer=null; spFlushing=null; spInFlight=[]; spRevision++; ui.sp=null; }
function spRetry() { clearTimeout(spRetryTimer); spRetryTimer = setTimeout(() => spFlush().catch(() => {}), 10000); }
function spUpdate(fn) {
  const runtime=window.flowSportRuntime, lease=runtime?.capture();
  if(runtime&&!runtime.canWrite())return Promise.reject(new Error("sport_owner_not_ready"));
  const s = spState(), C = SP(), prev = s.state, next = fn(prev);
  if(runtime&&!runtime.current(lease))return Promise.reject(new Error("sport_owner_changed"));
  if (!next || next === prev) return Promise.resolve();
  if (!s.demo) {
    const before = s.pending.length;
    s.pending.push(...C.stateChanges(prev, next));
    try { spPersistPending(); } catch (_) { s.pending.length = before; toast("Не хватает места для сохранения. Повторите после освобождения памяти."); return Promise.reject(new Error("outbox_storage")); }
  }
  spRevision++; s.state = next; spZone(); spRerender();
  return s.demo ? Promise.resolve() : spFlush();
}
function spFlush() {
  const runtime=window.flowSportRuntime, lease=runtime?.capture();
  if(runtime&&!runtime.canWrite())return Promise.resolve();
  const current=()=>window.flowSportRuntime===runtime&&(!runtime||runtime.current(lease));
  if (spFlushing) return spFlushing;
  const s = spState(), C = SP();
  if (s.demo || !s.pending.length || !s.state) return Promise.resolve();
  clearTimeout(spRetryTimer);
  spFlushing = (async () => {
    // Yield once so the shared promise is installed before a fast failure.
    await Promise.resolve();
    try {
      while (current() && s.pending.length) {
        spInFlight = s.pending; s.pending = [];
        const answer = await spCall("patch", { changes: spInFlight });
        if (!current()) return;
        if (!answer?.state || answer.error) throw new Error(answer?.error || "patch");
        s.state = C.applyStateChanges(answer.state, s.pending);
        runtime?.cache(s);
        spInFlight = []; spPersistPending(); s.saveError = "";
      }
    } catch (error) {
      if (!current()) return;
      s.pending = [...spInFlight, ...s.pending]; spInFlight = [];
      try { spPersistPending(); } catch (_) {}
      s.saveError = "Изменения сохранены на устройстве. Отправлю автоматически, когда появится связь.";
      spRetry(); throw error;
    } finally { if(current()){spFlushing = null; spRerender();} }
  })();
  return spFlushing;
}
window.addEventListener("online", () => spFlush().catch(() => {}));
/** Перерисовка без потери набранного: пока курсор в поле окна, ждём. */
function spRerender(force = false) {
  if (!["sport", "today"].includes(ui.page)) return;
  const field = document.activeElement;
  if (!force && field && field.closest?.(".sp-sheet, .sp-screen") && /INPUT|TEXTAREA|SELECT/.test(field.tagName) && field.type !== "checkbox" && field.type !== "range") return;
  render();
}
// Вернулись в приложение — подтянуть то, что отметили кнопкой в Telegram.
document.addEventListener("visibilitychange", () => {
  const runtime=window.flowSportRuntime, lease=runtime?.capture();
  if(runtime&&!runtime.canWrite())return;
  const s = spState(), C = SP();
  if (document.hidden || !s.state || s.demo || typeof window.sorokaSport !== "function") return;
  if (s.pending.length || spFlushing) { spFlush().catch(() => {}); return; }
  const revision = spRevision;
  spCall("load").then(answer => {
    if(window.flowSportRuntime!==runtime||runtime&&!runtime.current(lease))return;
    if (answer?.state && !s.pending.length && !spFlushing && revision === spRevision) {
      s.state = answer.state; s.catalog = answer.catalog || {}; spZone();
      runtime?.loaded(s,false);s.saveError="";
      if (s.scheduleDay && s.date === s.scheduleDay) s.date = C.todayKey();
      s.scheduleDay = C.todayKey(); spRerender();
    }
  }).catch(() => {});
});

function spDay() { const s = spState(); return SP().programDaySince(s.startedOn || SP().todayKey()); }
function spOptions() {
  const s = spState(), C = SP();
  const programs = C.workoutOptions(s.planDays, s.catalog, spDay(), s.startedOn || undefined, s.state);
  let all = spApplySwaps(spApplyExtras([...programs, ...spFreeOptions(s.state)], s.state), s.state);
  if (C.isSport2Enabled(s.state) && !s.practicePreview) {
    all = window.SportCoach?.overlay(all, s.state) || all;
    // E11a: один активный план. Старые программы остаются только прошлой
    // историей; иначе неделя и «Программа» снова смешивают несколько планов.
    if (all.some(option => option.sport2PlanId)) {
      const keep = option => option.sport2PlanId || option.historyOnly || option.key.startsWith("free|") ||
        Boolean(s.state.workouts?.[option.key]) || C.optionChecks(option, s.state).some(Boolean);
      all = all.filter(keep).map(option => option.sport2PlanId || option.historyOnly || option.key.startsWith("free|")
        ? option : { ...option, historyOnly: true });
    }
  }
  const visible = C.visibleWorkoutOptions(all, s.state);
  // В интерактивных экранах действует только план Sport 2.0: записанная
  // легаси-история остаётся в all, но не перебивает день новой программы.
  if (C.isSport2Enabled(s.state) && !s.practicePreview && all.some(option => option.sport2PlanId)) {
    return { all, visible: visible.filter(option => option.sport2PlanId || option.key.startsWith("free|")) };
  }
  return { all, visible };
}
// ------------------------------------------------------------ значки (из WooSport)

setInterval(() => {
  const s=spState();
  if (document.hidden || !s.state || s.demo || s.loading || s.pending.length || spFlushing || !["sport","today"].includes(ui.page)) return;
  if (s.scheduleDay && s.scheduleDay !== SP().todayKey()) spLoad();
}, 60000);

const SP_ICON = {
  dumbbell: '<svg class="sp-ic" viewBox="0 0 24 24" fill="currentColor"><rect x="1.6" y="8.6" width="2.6" height="6.8" rx=".8"/><rect x="4.8" y="6.4" width="3.2" height="11.2" rx="1"/><rect x="8" y="10.4" width="8" height="3.2"/><rect x="16" y="6.4" width="3.2" height="11.2" rx="1"/><rect x="19.8" y="8.6" width="2.6" height="6.8" rx=".8"/></svg>',
  play: '<svg class="sp-ic" viewBox="0 0 512 512" fill="currentColor"><path d="m22.4 256v-166.3c0-68.9 74.6-112 134.2-77.5l144.1 83.2 144.1 83.2c59.7 34.4 59.7 120.6 0 155l-144.1 83.2-144.1 83.2c-59.6 34.3-134.2-8.7-134.2-77.6z"/></svg>',
  technique: '<svg class="sp-ic" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M4.4 2.6h15.2a1.8 1.8 0 0 1 1.8 1.8v15.2a1.8 1.8 0 0 1-1.8 1.8H4.4a1.8 1.8 0 0 1-1.8-1.8V4.4a1.8 1.8 0 0 1 1.8-1.8zm2 4.2v2.4h11.2V6.8zm0 4.6v2.4h11.2v-2.4zm0 4.6v2.4h7v-2.4z"/></svg>',
  reset: '<svg class="sp-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.6 12a7.4 7.4 0 1 0 2.4-5.5"/><path d="M3.4 4.2v4.9h4.9"/></svg>',
  heart: '<svg class="sp-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M12 20.4 4.3 12.9a4.8 4.8 0 0 1 0-6.9 5 5 0 0 1 7 0l.7.7.7-.7a5 5 0 0 1 7 0 4.8 4.8 0 0 1 0 6.9z"/></svg>',
  heartOn: '<svg class="sp-ic" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.4 4.3 12.9a4.8 4.8 0 0 1 0-6.9 5 5 0 0 1 7 0l.7.7.7-.7a5 5 0 0 1 7 0 4.8 4.8 0 0 1 0 6.9z"/></svg>',
  sun: '<svg class="sp-ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.4" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 1.6v3M12 19.4v3M1.6 12h3M19.4 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M19.4 4.6l-2.1 2.1M6.7 17.3l-2.1 2.1"/></g></svg>',
  moon: '<svg class="sp-ic" viewBox="0 0 24 24" fill="currentColor"><path d="M21.4 14.3A9.4 9.4 0 0 1 9.7 2.6a9.4 9.4 0 1 0 11.7 11.7z"/></svg>',
  pause: '<svg class="sp-ic" viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="5.5" width="3.6" height="13" rx="1"/><rect x="13.4" y="5.5" width="3.6" height="13" rx="1"/></svg>',
  resume: '<svg class="sp-ic" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5 19 12 8 18.5z"/></svg>',
  skip: '<svg class="sp-ic" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5.5 15 12 6 18.5z"/><rect x="16.5" y="5.5" width="3" height="13" rx="1"/></svg>',
};
const SP_EQUIPMENT_ICON = {
  gym: '<path d="M2 3h20v2H2zM3 5h2v16H3zM19 5h2v16h-2zM7 10h10v2H7zM7 16h10v2H7zM8 8h2v6H8zM14 8h2v6h-2z"/>',
  bodyweight: '<circle cx="12" cy="4.3" r="2.7"/><path d="M12 7.6c-1 0-1.9.4-2.5 1.1L6 12a1.4 1.4 0 0 0 1.6 2.3l1.8-.9v2.2l-2.6 5.1a1.5 1.5 0 0 0 2.6 1.3L12 17.7l2.6 4.3a1.5 1.5 0 0 0 2.6-1.3l-2.6-5.1v-2.2l1.8.9A1.4 1.4 0 0 0 18 12l-3.5-3.3c-.6-.7-1.5-1.1-2.5-1.1z"/>',
  dumbbells: '<rect x="1.6" y="8.6" width="2.6" height="6.8" rx=".8"/><rect x="4.8" y="6.4" width="3.2" height="11.2" rx="1"/><rect x="8" y="10.4" width="8" height="3.2"/><rect x="16" y="6.4" width="3.2" height="11.2" rx="1"/><rect x="19.8" y="8.6" width="2.6" height="6.8" rx=".8"/>',
  barbell: '<rect x="1.2" y="11" width="21.6" height="2" rx=".6"/><rect x="3" y="6.2" width="2.6" height="11.6" rx=".8"/><rect x="6.4" y="8.4" width="2" height="7.2" rx=".6"/><rect x="15.6" y="8.4" width="2" height="7.2" rx=".6"/><rect x="18.4" y="6.2" width="2.6" height="11.6" rx=".8"/>',
  kettlebell: '<path d="M12 1.8a6 6 0 0 0-5.4 8.6l2.6-1.4a3.4 3.4 0 1 1 5.6 0l2.6 1.4A6 6 0 0 0 12 1.8z"/><path d="M12 9.2c-4.1 0-7.4 3.6-7.4 8 0 2.1.8 4 2.1 5.2h10.6c1.3-1.2 2.1-3.1 2.1-5.2 0-4.4-3.3-8-7.4-8z"/>',
  plates: '<path fill-rule="evenodd" d="M15.2 3.4a8.9 8.9 0 1 1 0 17.8 8.9 8.9 0 0 1 0-17.8zm0 6.4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM7.4 6.2a6.1 6.1 0 0 1 2.6.6 10.5 10.5 0 0 0 0 10.6 6.1 6.1 0 1 1-2.6-11.2zm0 4.3a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z"/>',
  band: '<g transform="rotate(-24 12 12)"><path fill-rule="evenodd" d="M5.4 8.2h13.2a3.8 3.8 0 0 1 0 7.6H5.4a3.8 3.8 0 0 1 0-7.6zm0 2.6a1.2 1.2 0 0 0 0 2.4h13.2a1.2 1.2 0 0 0 0-2.4z"/></g>',
  pullup_bar: '<rect x="1.8" y="3.4" width="20.4" height="2.2" rx="1.1"/><rect x="3.6" y="5.6" width="2.9" height="15.4" rx=".6"/><rect x="17.5" y="5.6" width="2.9" height="15.4" rx=".6"/>',
  pushup_bars: '<rect x="1.6" y="7.6" width="8.8" height="2.6" rx="1.3"/><rect x="2.6" y="10" width="2.2" height="6.4"/><rect x="7.2" y="10" width="2.2" height="6.4"/><rect x="1.2" y="16" width="9.6" height="2.4" rx="1.2"/><rect x="13.6" y="7.6" width="8.8" height="2.6" rx="1.3"/><rect x="14.6" y="10" width="2.2" height="6.4"/><rect x="19.2" y="10" width="2.2" height="6.4"/><rect x="13.2" y="16" width="9.6" height="2.4" rx="1.2"/>',
  load: '<path fill-rule="evenodd" d="M12 2.5a3 3 0 0 1 2.6 4.5H18a1.6 1.6 0 0 1 1.55 1.2l2.3 10.4A1.6 1.6 0 0 1 20.3 20.5H3.7a1.6 1.6 0 0 1-1.55-1.9L4.45 8.2A1.6 1.6 0 0 1 6 7h3.4A3 3 0 0 1 12 2.5zm0 1.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"/>',
  sets: '<rect x="3" y="4" width="18" height="3.4" rx="1.7"/><rect x="3" y="10.3" width="18" height="3.4" rx="1.7"/><rect x="3" y="16.6" width="11" height="3.4" rx="1.7"/>',
  bench: '<rect x="2.4" y="9.4" width="19.2" height="3" rx="1"/><rect x="2.4" y="4.6" width="6.4" height="2.6" rx="1"/><rect x="4.4" y="12.4" width="2.4" height="6.8" rx=".6"/><rect x="17.2" y="12.4" width="2.4" height="6.8" rx=".6"/>',
  expander: '<path fill-rule="evenodd" d="M12 2.6a9.4 9.4 0 1 1 0 18.8 9.4 9.4 0 0 1 0-18.8zm0 4.4a4.9 4.3 0 1 0 0 8.6 4.9 4.3 0 0 0 0-8.6zM7.2 8.9a2.1.7-42 1 1 3.1-2.8 2.1.7-42 1 1-3.1 2.8z"/>',
  powerball: '<circle cx="12" cy="12" r="6.6"/><ellipse cx="12" cy="12" rx="10.4" ry="4.2" transform="rotate(-62 12 12)" fill="none" stroke="currentColor" stroke-width="1.9"/>',
  weight: '<path fill-rule="evenodd" d="M4 4.4h16a1.9 1.9 0 0 1 1.9 1.9v11.4a1.9 1.9 0 0 1-1.9 1.9H4a1.9 1.9 0 0 1-1.9-1.9V6.3A1.9 1.9 0 0 1 4 4.4zm0 2.4a.6.6 0 0 0-.6.6v9.6h17.2V7.4a.6.6 0 0 0-.6-.6z"/><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" d="M7.4 14.6a5.4 5.4 0 0 1 9.2-3.8"/><path d="M12 14.9 15.6 10l1.3 1-4 4.6z"/>',
  height: '<path fill-rule="evenodd" d="M8.4 2.2h7.2a1.4 1.4 0 0 1 1.4 1.4v16.8a1.4 1.4 0 0 1-1.4 1.4H8.4A1.4 1.4 0 0 1 7 20.4V3.6a1.4 1.4 0 0 1 1.4-1.4zm.2 3.6v1.5h3.6V5.8zm0 3.6v1.5h2.2V9.4zm0 3.6v1.5h3.6V13zm0 3.6v1.5h2.2v-1.5z"/>',
};
const spEquipIcon = id => SP_EQUIPMENT_ICON[id] ? `<svg class="sp-ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${SP_EQUIPMENT_ICON[id]}</svg>` : "";

// ------------------------------------------------------------ страница

const SP_TABS = [["today", "Сегодня"], ["training", "Тренировка"], ["goals", "Цели"], ["profile", "Профиль"]];

/** Шапка раздела остаётся видимой и на телефоне: это не lv/dm-заголовок,
 *  который общая оболочка скрывает в компактном режиме. */
function spScreenHeader() {
  return `<header class="sp-head"><h1>Спорт</h1></header>`;
}
function spShell(content, view = "") {
  return `<div class="sp-screen"${view ? ` data-view="${view}"` : ""}>${spScreenHeader()}${content}</div>`;
}
/** На 320 ряд дней прокручивается локально; выбранный день остаётся видимым. */
function spCenterWeekDay() {
  const row = document.querySelector(".sp-screen .sp-week-days");
  if (!row || row.scrollWidth <= row.clientWidth + 1) return;
  const active = row.querySelector(".on");
  if (!active) return;
  row.scrollLeft = Math.max(0, active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2);
}
/** Вкладки стоят ровно под текущей высотой общей шапки, даже когда она сжимается. */
function spUpdateStickyTop() {
  if (!document.querySelector(".sp-screen .sp-tabs")) return;
  const topbar = document.querySelector(".dm-topbar");
  const top = topbar ? Math.max(0, Math.round(topbar.getBoundingClientRect().bottom)) : 0;
  document.documentElement.style.setProperty("--sp-sticky-top", `${top}px`);
}
document.addEventListener("scroll", spUpdateStickyTop, { passive: true });
window.addEventListener("resize", spUpdateStickyTop);
setInterval(() => { if (document.querySelector(".sp-screen")) spUpdateStickyTop(); }, 500);

const SP2_TABS = [["today", "Сегодня"], ["training", "Программа"], ["history", "История"]];
const SP2_SUBSCREENS = { settings: "Настройки спорта", inventory: "Инвентарь", profile: "Мой профиль", goals: "Мои цели", workout: "Состав и замены", library: "Библиотека", autoreg: "Готовность", flex: "Гибкость" };
function sp2Screen(failed, banner) {
  const s = spState();
  const title = SP2_SUBSCREENS[s.tab];
  const back = s.tab === "settings" ? s.sport2Return || "today" : s.tab === "workout" ? s.workoutReturn || "training" : s.tab === "library" ? s.libraryReturn || "today" : ["autoreg", "flex"].includes(s.tab) ? s.extraReturn || "today" : "settings";
  const head = title
    ? `<header class="sp2-f-head sub"><button class="sp2-f-icon" type="button" data-action="sp-tab" data-tab="${back}" aria-label="Назад">${icon("left")}</button><h1>${title}</h1></header>`
    : `<header class="sp2-f-head"><strong>Спорт</strong><span class="sp2-f-head-actions"><button class="sp2-f-icon" type="button" data-action="sp-2-library" aria-label="Библиотека упражнений">${icon("list")}</button><button class="sp2-f-icon gear" type="button" data-action="sp-2-settings" aria-label="Настройки спорта">${icon("settings")}</button></span></header>
      <nav class="sp2-f-tabs" role="tablist" aria-label="Спорт">${SP2_TABS.map(([key, label]) => `<button type="button" role="tab" aria-selected="${s.tab === key}" data-action="sp-tab" data-tab="${key}">${label}</button>`).join("")}</nav>`;
  const screens = {
    today: spTodayScreen, training: spTrainingScreen, history: spHistoryScreen, goals: spGoalsScreen,
    profile: spProfileScreen, settings: sp2SettingsScreen,
    inventory: () => (window.SportCoach?.slot("inventory") || "") + spEquipment(), workout: sp2WorkoutScreen,
    library: () => window.SportCatalogUI?.screen() || "",
    autoreg: () => window.SportExtra?.autoregScreen() || "",
    flex: () => window.SportExtra?.flexScreen() || "",
  };
  return `<div class="sp-screen sp2-f" data-view="${s.tab}">${head}${failed}${(screens[s.tab] || spTodayScreen)()}${banner}</div>${spSheetHtml()}`;
}
SP_ACTIONS["sp-2-settings"] = () => {
  const s = spState();
  s.sport2Return = s.tab;
  SP_ACTIONS["sp-tab"]({ dataset: { tab: "settings" } });
};
SP_ACTIONS["sp-schedule-force"] = async control => {
  control.disabled = true;
  const shifted = await window.SportSchedule?.force?.();
  if (!shifted) control.disabled = false;
};
SP_ACTIONS["sp-2-workout"] = control => {
  if (spTimerGuard()) return;
  const s = spState(), option = spOptions().visible.find(o => o.key === control.dataset.key);
  if (!option) return;
  s.workoutReturn = s.tab;
  s.workoutPreviewKey = option.key;
  s.date = option.date;
  s.kind = option.kind;
  SP_ACTIONS["sp-tab"]({ dataset: { tab: "workout" } });
};

const sp2Completed = (option, state) => Boolean(state.workouts?.[option.key]) || SP().optionCompletion(option, state) === 100;
const sp2WeekNumber = (start, date) => 1 + Math.floor((Date.parse(date) - Date.parse(start)) / 604800000);
const sp2DayName = (date, long = false) => new Intl.DateTimeFormat("ru-RU", { weekday: long ? "long" : "short", timeZone: "UTC" }).format(new Date(date));
function sp2DayHeading(date) {
  const C = SP(), today = C.todayKey();
  const label = date === today ? "Сегодня" : date === C.offsetDateKey(today, -1) ? "Вчера" : date === C.offsetDateKey(today, 1) ? "Завтра" : "Тренировки";
  return `<div class="sp2-f-dayhead"><div><h1>${label}</h1><p>${sp2DayName(date, true)}, ${spDateLong(date)}</p></div>
    <button class="sp2-f-icon" type="button" data-action="sp-month" aria-expanded="${Boolean(spState().monthOpen)}" aria-label="${spState().monthOpen ? "Скрыть месяц" : "Показать месяц"}">${icon("calendar")}</button></div>`;
}
function sp2Week(options) {
  const s = spState(), C = SP(), today = C.todayKey();
  const monday = C.startOfWeekKey(s.date);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = C.offsetDateKey(monday, index);
    // Mobility parts are optional: they light a day when done, never count as planned.
    const slots = [C.selectedOption(options, date, "main", s.state)].filter(Boolean);
    const parts = C.dayParts ? C.dayParts(options, date, s.state) : [];
    const count = [...slots, ...parts].filter(option => sp2Completed(option, s.state)).length;
    return { date, planned: slots.length, count };
  });
  const planned = days.reduce((sum, day) => sum + day.planned, 0);
  const program = sp2SelectedProgram(options, s.date);
  const first = program && sp2ProgramStart(program);
  const week = first && sp2WeekNumber(first, s.date);
  const weeks = first && Math.max(...program.options.map(o => sp2WeekNumber(first, o.originalDate || o.date)));
  return `<section class="sp2-f-card sp2-f-week" aria-label="Неделя">
    <div class="sp2-f-days">${days.map(({date, planned, count}) => `<button type="button" data-action="sp-date" data-date="${date}" data-planned="${planned > 0}" aria-pressed="${date === s.date}"${date === today ? ' aria-current="date"' : ''} aria-label="${sp2DayName(date)}, ${spDateLong(date)}${planned ? `, ${planned} ${spPlural(planned, "занятие", "занятия", "занятий")}${count ? `, есть завершённые` : ""}` : ""}"><small>${sp2DayName(date)}</small><b>${Number(date.slice(8))}</b></button>`).join("")}</div>
    <div class="sp2-f-track" aria-hidden="true">${days.map(({date, planned, count}, index) => `<i class="${count ? "done" : date === s.date ? "current" : ""}${count && days[index + 1]?.count ? " link" : ""}" ${planned || date === s.date ? "data-mark" : ""}></i>`).join("")}</div>
    <div class="sp2-f-weekfoot"><span>${week >= 1 && week <= weeks ? `Неделя <b>${week}</b> из ${weeks}` : `Неделя с ${spDateShort(monday)}`}</span><span><b>${planned}</b> ${spPlural(planned, "занятие", "занятия", "занятий")}</span></div>
  </section>
  ${s.monthOpen ? `<div class="sp2-f-calendar"><div class="sp2-f-date-controls"><button class="sp2-f-icon" type="button" data-action="sp-week-shift" data-d="-1" aria-label="Неделя назад">${icon("left")}</button><button class="text-action" type="button" data-action="sp-today">Вернуться к сегодня</button><button class="sp2-f-icon" type="button" data-action="sp-week-shift" data-d="1" aria-label="Неделя вперёд">${icon("right")}</button></div>${spCalendar(options)}</div>` : s.date !== today ? '<button class="text-action sp2-f-return" type="button" data-action="sp-today">Вернуться к сегодня</button>' : ""}`;
}
function sp2DayHero(options, date) {
  const s = spState(), C = SP();
  const planOptions = options.filter(option => option.sport2PlanId);
  const parts = C.dayParts ? C.dayParts(planOptions, date, s.state) : [];
  const selected = [C.selectedOption(planOptions, date, "main", s.state), ...(parts.length ? parts : [C.selectedOption(planOptions, date, "splits", s.state)])].filter(Boolean);
  const free = options.filter(option => option.key.startsWith("free|") && option.date === date &&
    !option.historyOnly && !option.deleted);
  const all = [...selected, ...free.filter(option => !selected.some(item => item.key === option.key))];
  if (!all.length) return `<section class="sp2-f-card sp2-f-plan"><h2>${C.withinProgram(options, date) ? "День отдыха" : "На эту дату занятий нет"}</h2><button class="ghost-button" data-action="sp-tab" data-tab="training" type="button">Открыть программу</button></section>`;
  const today = C.todayKey();
  const open = option => date <= today && !option.historyOnly && !sp2Completed(option, s.state);
  const lead = all.find(open) || all[0];
  const plan = lead.plan;
  const primary = C.knownMuscles(plan.exercises.flatMap(e => e.muscles?.primary || []));
  const secondary = C.knownMuscles(plan.exercises.flatMap(e => e.muscles?.secondary || []));
  if ((primary.length || secondary.length) && !window.SportFigures) spFiguresNeeded();
  const figures = window.SportFigures;
  const media = figures && (primary.length || secondary.length)
    ? spFigureSvg(spShapes(primary), spShapes(secondary), figures.FIGURE_VIEWBOX, false) : "";
  const label = option => option.key.startsWith("free|") ? "Свободная тренировка" : option.kind === "splits" ? (parts.length > 1 ? "Мобилити" : "Растяжка") : "Тренировка";
  const partNote = option => parts.length > 1 && parts.includes(option) ? ` · часть ${parts.indexOf(option) + 1} из ${parts.length}` : "";
  const partsDone = parts.filter(option => sp2Completed(option, s.state)).length;
  const program = sp2Programs(options).find(p => p.key === C.optionProgramKey(lead));
  const startDate = program && sp2ProgramStart(program);
  const original = lead.originalDate || lead.date;
  const week = startDate && sp2WeekNumber(startDate, original);
  const weekDay = week && Math.round((Date.parse(original) - Date.parse(startDate)) / 86400000) % 7 + 1;
  const duration = sp2Duration(lead);
  const count = plan.exercises.length;
  const sets = plan.exercises.reduce((sum, e) => sum + C.exerciseSets(e), 0);
  const start = (option, main) => open(option)
    ? `<button class="${main ? "primary-button sp2-f-primary" : "ghost-button"}" type="button" data-action="sp-start-day" data-key="${spEsc(option.key)}">${C.optionCompletion(option, s.state) > 0 || spTimer.session?.key === option.key ? "Продолжить" : "Начать"}</button>`
    : sp2Completed(option, s.state) ? `<span class="sp2-f-complete">${icon("check")} Готово</span>`
    : date > today && !option.historyOnly && option.kind === "main" ? `<button class="${main ? "primary-button sp2-f-primary" : "ghost-button"}" type="button" data-action="sp-run-day" data-key="${spEsc(option.key)}">${s.state.workoutTimes?.[spTodayCopyKey(option)] ? "Продолжить" : "Выполнить сегодня"}</button>` : "";
  return `<article class="sp2-f-card sp2-f-hero">
    ${media ? `<div class="sp2-f-media" role="img" aria-label="${spEsc(C.muscleNames([...new Set([...primary, ...secondary])]))}">${media}</div>` : ""}
    <div class="sp2-f-herobody"><p class="sp2-f-kicker">${label(lead)} дня${parts.length > 1 && parts.includes(lead) ? ` · по желанию${partNote(lead)}` : week ? ` · неделя ${week}, день ${weekDay}` : ""}</p><h2>${spEsc(plan.title)}</h2>
    <p class="sp2-f-chips">${duration ? `<span>${duration}</span>` : ""}<span>${count} ${spPlural(count, "упражнение", "упражнения", "упражнений")}</span>${plan.focus ? `<span>${spEsc(plan.focus)}</span>` : ""}</p></div></article>
    <button class="sp2-f-card sp2-f-composition" type="button" data-action="sp-2-workout" data-key="${spEsc(lead.key)}"><strong>Состав и замены</strong><span>${sets} ${spPlural(sets, "подход", "подхода", "подходов")} ${icon("right")}</span></button>
    ${open(lead) || (date > today && !sp2Completed(lead, s.state)) ? `<div class="sp2-f-cta">${start(lead, true)}</div>` : start(lead, true)}
    ${parts.length > 1 && parts.includes(lead) ? `<p class="section-note sp2-f-partsnote">Части можно делать в любое время дня и в любом порядке. Сделано ${partsDone} из ${parts.length} — несделанное не считается пропуском.</p>` : ""}
    ${all.filter(option => option !== lead).map(option => `<div class="sp2-f-card sp2-f-secondary"><button type="button" data-action="sp-2-workout" data-key="${spEsc(option.key)}"><small>${label(option)}${partNote(option)}</small><strong>${spEsc(option.plan.title)}</strong></button>${start(option, false)}</div>`).join("")}`;
}

function renderSportPage() {
  const s = spState();
  if(s.practicePreview&&!s.loading&&!s.error)spLoad();
  if (!SP()) return spShell(`<p class="section-note">Не загрузился модуль спорта — обновите приложение.</p>`);
  if (!s.state) {
    spLoad();
    return spShell(s.error ? `<section class="en-wait en-load-error" role="status"><strong>Не удалось загрузить спорт</strong><p class="section-note">${spEsc(s.error)}</p><button type="button" class="ghost-button" data-action="sp-load-retry">Повторить</button></section>` : `<div class="en-wait" role="status" aria-busy="true"><span class="live-spin" aria-hidden="true"></span><p class="section-note">Загружаем тренировки…</p></div>`);
  }
  const C = SP();
  const banner = s.demo ? `<p class="sp-demo">Демо WooSport · данные не сохраняются</p>` : "";
  const failed = (s.saveError ? `<p class="sp-error" role="alert">${spEsc(s.saveError)}</p>` : "") + (s.error ? `<div class="sp-error" role="status">${spEsc(s.error)} <button type="button" class="text-action" data-action="sp-load-retry">Повторить</button></div>` : "");
  if (C.isSport2Enabled(s.state)) return sp2Screen(failed, banner);
  if (SP2_SUBSCREENS[s.tab] && !SP_TABS.some(([key]) => key === s.tab)) s.tab = "today";
  const profileGap = C.profileGaps(s.state).profile;
  const tabItems = SP_TABS;
  if (s.tab === "history") s.tab = "goals";
  const tabs = `<div class="sp-tabs" role="tablist">${tabItems.map(([key, label]) => `<button type="button" role="tab" class="${s.tab === key ? "active" : ""}" aria-selected="${s.tab === key}" data-action="sp-tab" data-tab="${key}">${label}${key === "profile" && profileGap ? '<i class="sp-dot" aria-label="есть незаполненное"></i>' : ""}</button>`).join("")}</div>`;
  const body = s.tab === "history" ? spHistoryScreen() : s.tab === "training" ? spTrainingScreen() : s.tab === "goals" ? spGoalsScreen() : s.tab === "profile" ? spProfileScreen() : spTodayScreen();
  setTimeout(() => { spCenterWeekDay(); spUpdateStickyTop(); }, 0);
  return spShell(`${failed}${tabs}${body}${banner}`, s.tab) + spSheetHtml();
}
// ------------------------------------------------------------ окна (шторки Flow)

function spOpen(kind, extra = {}) { const s = spState(); s.sheet = { kind, ...extra }; s.sheetError = ""; render(); }
function spClose() { if (!confirmSheetDiscard(document.querySelector(".sp-sheet"))) return; const s = spState(); s.sheet = null; s.sheetError = ""; render(); }
function spSheetHtml() {
  const s = spState();
  if (!s.sheet || !SP_SHEETS[s.sheet.kind]) return "";
  const view = SP_SHEETS[s.sheet.kind](s.sheet);
  if (!view) return "";
  return `<div class="modal-backdrop sp-backdrop" data-action="sp-backdrop"><section class="sheet sp-sheet ${view.wide ? "is-wide" : ""}${SP().isSport2Enabled(s.state) && s.sheet.kind === "section" && s.sheet.section === "equipment" ? " sp2-equipment" : ""}${SP().isSport2Enabled(s.state) && s.sheet.kind === "reminders" ? " sp2-reminders" : ""}" role="dialog" aria-modal="true" aria-label="${spEsc(view.title)}"><div class="sheet-handle"></div><div class="sheet-head"><h2>${spEsc(view.title)}</h2>${view.action || ""}<button class="icon-button" type="button" data-action="sp-close" aria-label="Закрыть">${icon("close")}</button></div>${view.body}${s.sheetError ? `<p class="sp-error" role="alert">${spEsc(s.sheetError)}</p>` : ""}</section></div>`;
}
function spSheetError(message) { spState().sheetError = message; render(); }

// ------------------------------------------------------------ «Сегодня»

// «Сегодня» — что сделать в этот день: тренировка, отметки, счётчики. Дата —
// из полосы недели; месяц раскрывается по нажатию.
function spTodayScreen() {
  const s = spState(), C = SP();
  const today = C.todayKey(), date = s.date;
  const { visible } = spOptions();
  const parts = C.isSport2Enabled(s.state)
    ? [sp2DayHeading(date), sp2Week(visible), window.SportSchedule?.banner() || "", window.SportTips?.today(s.state, visible, date, window.SportSchedule?.state?.()) || "", sp2DayHero(visible, date), window.SportExtra?.quick() || "", window.SportCoach?.slot("latest") || ""]
    : [spWeekStrip(visible), spDayWorkoutCard(visible, date)];
  parts.push(spTestCard(visible, date));
  if (date <= today) parts.push(spDayList(visible, date));
  return parts.join("");
}
/** Неделя полосой: выбор дня для «Сегодня» и «Тренировки». Месяц — по нажатию. */
function spWeekStrip(options) {
  const s = spState(), C = SP(), today = C.todayKey();
  const monday = C.startOfWeekKey(s.date);
  const days = Array.from({ length: 7 }, (_, i) => C.offsetDateKey(monday, i));
  const names = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  const status = date => {
    const main = options.filter(o => o.date === date && (o.kind === "main" || o.kind === "splits"));
    if (!main.length) return "";
    const pct = Math.max(...main.map(o => C.optionCompletion(o, s.state)));
    return date > today ? "plan" : pct === 100 ? "done" : date < today ? "missed" : pct > 0 ? "part" : "plan";
  };
  const label = s.date === C.offsetDateKey(today, -1) ? "Вчера" : s.date === C.offsetDateKey(today, 1) ? "Завтра" : "";
  const month = s.monthOpen ? spCalendar(options) : "";
  const week = spWeekStats(options, s.state);
  return `<section class="sp-week"><div class="sp-week-head"><button class="icon-button" type="button" data-action="sp-week-shift" data-d="-1" aria-label="Неделя назад">${icon("left", "icon-sm")}</button><div class="sp-week-title"><b>${label ? `${label} · ` : ""}${spDateLong(s.date)}</b></div><button class="icon-button sp-month-toggle" type="button" data-action="sp-month" aria-expanded="${Boolean(s.monthOpen)}" aria-label="${s.monthOpen ? "Скрыть месяц" : "Показать месяц"}">${icon("calendar", "icon-sm")}</button><button class="icon-button" type="button" data-action="sp-week-shift" data-d="1" aria-label="Неделя вперёд">${icon("right", "icon-sm")}</button></div>
    <div class="sp-week-days" data-sp-week-days>${days.map((d, i) => `<button type="button" class="${[d === s.date ? "on" : "", d === today ? "today" : "", status(d)].join(" ")}" data-action="sp-date" data-date="${d}" aria-pressed="${d === s.date}"><small>${names[i]}</small><b>${Number(d.slice(8))}</b><i></i></button>`).join("")}</div>
    <div class="sp-week-summary"><small>На этой неделе</small><b>${week.done} из ${week.planned}</b><span>${week.seconds ? C.formatDuration(week.seconds) : "Пока без времени"}${week.habits ? ` · ${week.habits}% отметок` : ""}</span></div>
    ${s.date !== today ? `<button class="text-action sp-center" type="button" data-action="sp-today">Вернуться к сегодня</button>` : ""}</section>${month}`;
}

/** Тренировка выбранного дня: одно главное действие и тихие подробности. */
function spDayWorkoutCard(options, date) {
  const s = spState(), C = SP(), today = C.todayKey();
  const sport2 = C.isSport2Enabled(s.state);
  const kinds = ["main", "splits"].map(kind => C.selectedOption(options, date, kind, s.state)).filter(Boolean);
  if (!kinds.length) {
    if (C.withinProgram(options, date)) return `<section class="sp-quiet-state">${sport2 ? "" : '<p class="sp-kicker">Тренировка дня</p>'}<h2>День отдыха</h2>${sport2 ? "" : '<p class="section-note">Мышцы растут между тренировками. Лёгкое движение, сон и вода — лучшее, что можно сделать сегодня.</p>'}<button class="text-action" type="button" data-action="sp-free-new">${sport2 ? "Свободная тренировка" : "+ Всё-таки потренироваться"}</button></section>`;
    const programs = spProgramProgress(options, s.state).length;
    return `<section class="sp-quiet-state"><p class="sp-kicker">Тренировка дня</p><h2>${programs ? "На этот день ничего нет" : "Программы ещё нет"}</h2>${programs ? `<p class="section-note">Можно записать свободную тренировку.</p>` : ""}<div class="sp-row-actions">${programs ? "" : `<button class="primary-button" type="button" data-action="sp-import-open">Новая программа с ИИ</button>`}<button class="ghost-button" type="button" data-action="sp-free-new">Свободная тренировка</button></div></section>`;
  }
  const items = kinds.map(option => {
    const checks = C.optionChecks(option, s.state);
    const total = option.plan.exercises.length;
    const done = option.plan.exercises.filter((e, i) => C.completedSets(checks[i], C.exerciseSets(e)) >= C.exerciseSets(e)).length;
    const pct = C.optionCompletion(option, s.state);
    const finished = Boolean(s.state.workouts?.[option.key]) || pct === 100;
    const seconds = C.workoutSeconds(s.state, option);
    const future = date > today;
    const doneSets = option.plan.exercises.reduce((sum, e, i) => sum + C.completedSets(checks[i], C.exerciseSets(e)), 0);
    const totalSets = option.plan.exercises.reduce((sum, e) => sum + C.exerciseSets(e), 0);
    return { option, total, done, doneSets, totalSets, pct, finished, seconds, future };
  });
  const primary = items.find(item => !item.finished && !item.future) || items[0];
  const others = items.filter(item => item !== primary);
  const action = (item, isPrimary = true) => item.finished
    ? `<span class="sp-done-pill">${icon("check", "icon-sm")}Готово${item.seconds ? ` · ${C.formatDuration(item.seconds)}` : ""}</span>`
    : item.future ? (item.option.kind === "main"
      ? `<button class="${sport2 && !isPrimary ? "ghost-button" : "primary-button"}" type="button" data-action="sp-run-day" data-key="${spEsc(item.option.key)}">${s.state.workoutTimes?.[spTodayCopyKey(item.option)] ? "Продолжить" : "Выполнить сегодня"}</button>`
      : `<span class="sp-quiet-pill">${C.formatDuration(C.estimateWorkoutSeconds(item.option.plan))}</span>`)
    : item.option.historyOnly ? "" : `<button class="${sport2 && !isPrimary ? "ghost-button" : "primary-button"}" type="button" data-action="sp-start-day" data-key="${spEsc(item.option.key)}">${item.pct > 0 || spTimer.session?.key === item.option.key ? "Продолжить" : "Начать"}</button>`;
  const lead = primary;
  const leadDescription = sport2
    ? `≈ ${C.formatDuration(C.estimateWorkoutSeconds(lead.option.plan))} · ${lead.total} упр.`
    : `${lead.doneSets} из ${lead.totalSets} подходов · ≈ ${C.formatDuration(C.estimateWorkoutSeconds(lead.option.plan))}`;
  const muscleIds = sport2 ? lead.option.plan.exercises.flatMap(e => e.muscles?.primary || []) : [];
  const muscles = sport2 ? C.knownMuscles(muscleIds) : [];
  if (sport2 && muscles.length && !window.SportFigures) spFiguresNeeded();
  const figure = sport2 && muscles.length && window.SportFigures
    ? `<span class="sp2-day-figure">${spFigureSvg(spShapes(muscles), new Set(), window.SportFigures.FIGURE_VIEWBOX, false)}</span>` : "";
  const focus = `<section class="sp-focus ${sport2 ? "sp2-day" : ""} ${lead.finished ? "is-done" : ""}"><div class="sp-focus-meta"><span>${lead.option.kind === "splits" ? "Растяжка дня" : "Тренировка дня"}</span><span>${spEsc(lead.option.programTitle)}</span></div><button type="button" class="sp-focus-title" data-action="sp-tab" data-tab="training">${figure}<h2>${spEsc(lead.option.plan.title)}</h2>${lead.option.plan.focus ? `<small>${spEsc(lead.option.plan.focus)}</small>` : ""}</button>
    <span class="sp-progress sp-focus-progress" role="progressbar" aria-label="Выполнено подходов" aria-valuemin="0" aria-valuemax="${lead.totalSets}" aria-valuenow="${lead.doneSets}"><i style="width:${lead.pct}%"></i></span>
    <div class="sp-focus-foot"><span>${leadDescription}</span>${action(lead)}</div></section>`;
  const rest = others.map(item => `<section class="sp-quiet-row"><button type="button" class="sp-quiet-row-main" data-action="sp-tab" data-tab="training"><small>${item.option.kind === "splits" ? "Растяжка дня" : "Тренировка дня"}</small><strong>${spEsc(item.option.plan.title)}</strong><span>${item.doneSets} из ${item.totalSets} подходов · ≈ ${C.formatDuration(C.estimateWorkoutSeconds(item.option.plan))}</span></button>${action(item, false)}</section>`).join("");
  return `${focus}${rest}`;
}

/** Всё, что отмечается за день, — одним списком: подвижность, душ, свои привычки. Подъём и сон — в разделе «Сон». */
function spDayList(options, date) {
  const s = spState(), C = SP(), today = C.todayKey();
  const rows = [];
  const mobility = ["main", "splits", "test"].map(kind => C.selectedOption(options, date, kind, s.state)?.mobility).find(Boolean);
  // A mobility day is mobility already: no second "morning mobility" habit row.
  if (!(C.dayParts && C.dayParts(options, date, s.state).length > 1)) rows.push(spMobilityRow(date, mobility));
  rows.push(spHabitRow({ id: "shower", label: "Контрастный душ", marks: s.state.showers || {}, date }));
  for (const [id, habit] of Object.entries(s.state.customHabits || {})) {
    if (habit.archived || habit.createdOn > date) continue;
    rows.push(spHabitRow({ id, label: habit.name, marks: s.state.habitChecks?.[id] || {}, date, total: C.habitTarget(habit), dayParts: C.isMorningEvening(habit), since: habit.createdOn, reminders: C.habitReminders(habit).map(r => r.time), editable: true }));
  }
  const counters = spCounterRows();
  const counterBlock = counters
    ? `<div class="sp-day-counters"><div class="sp-day-counters-head"><span>Без срывов</span><button class="text-action" type="button" data-action="sp-counter-new">+ счётчик</button></div>${counters}</div>`
    : `<button class="sp-add-row" type="button" data-action="sp-counter-new">+ счётчик</button>`;
  return `<section class="sp-block"><div class="sp-block-head"><h2>${date === today ? "Отметки дня" : "Отметки"}</h2><button class="text-action" type="button" data-action="sp-habit-new">+ привычка</button></div>${rows.join("")}${counterBlock}</section>`;
}
/** Утренняя подвижность — не разминка перед занятием: она про тело, одинаковая в любой день. */
function spMobilityRow(date, plan) {
  const s = spState(), C = SP();
  const exercises = plan?.exercises || [];
  const total = exercises.length || 5;
  const value = s.state.warmups?.[date];
  const complete = typeof value === "number" ? value >= total : Boolean(value);
  const flags = Object.fromEntries(Object.entries(s.state.warmups || {}).map(([k, v]) => [k, typeof v === "number" ? v >= total : Boolean(v)]));
  const st = spStreak(flags, date);
  const open = s.open.mobility;
  return `<div class="sp-habit ${complete ? "done" : ""}"><div class="sp-habit-row"><button type="button" class="sp-habit-name" data-action="sp-toggle-open" data-key="mobility" aria-expanded="${Boolean(open)}"><i class="sp-caret"></i>Утренняя подвижность</button><span class="sp-streak ${st.atRisk ? "risk" : ""}"><b>${st.days}</b> ${st.atRisk ? `${spPlural(st.days, "день", "дня", "дней")} сгорит` : spPlural(st.days, "день", "дня", "дней")}</span><button type="button" class="sp-check ${complete ? "on" : ""}" data-action="sp-warmup" aria-pressed="${complete}" aria-label="Утренняя подвижность">${complete ? icon("check", "icon-sm") : ""}</button></div>
    ${open ? `<div class="sp-habit-more">${exercises.length ? `<ol class="sp-steps-list">${exercises.map(e => `<li><span>${spEsc(e.name)}</span><b>${spEsc(e.sets_reps)}</b></li>`).join("")}</ol>` : `<p class="section-note">В программе нет блока подвижности — отметьте по факту: суставная гимнастика, растяжка, 5–10 минут.</p>`}</div>` : ""}</div>`;
}
function spCalendar(options) {
  const s = spState(), C = SP();
  const today = C.todayKey();
  const dates = Array.from({ length: 28 }, (_, i) => C.offsetDateKey(s.weekStart, i));
  const completion = date => date > today ? 0 : Math.max(0, ...options.filter(o => o.date === date && o.kind === "main").map(o => C.optionCompletion(o, s.state)));
  const planned = date => options.some(o => o.date === date && o.kind === "main");
  const tests = new Set(options.filter(o => o.kind === "test").map(o => o.date));
  const month = new Intl.DateTimeFormat("ru-RU", { month: "long", timeZone: "UTC" });
  const first = month.format(C.dateFromKey(dates[0])), last = month.format(C.dateFromKey(dates[27]));
  const cells = dates.map(date => {
    const pct = completion(date);
    const cls = ["sp-day", date === today ? "today" : "", date === s.date ? "selected" : "", pct === 100 ? "done" : date < today && planned(date) ? "missed" : "", tests.has(date) ? "test" : ""].filter(Boolean).join(" ");
    const marks = date <= today ? `<span class="sp-day-marks"><i class="${s.state.warmups?.[date] ? "on" : ""}"></i><i class="${s.state.showers?.[date] ? "on" : ""}"></i></span>` : "";
    return `<button type="button" class="${cls}" data-action="sp-date" data-date="${date}" aria-pressed="${date === s.date}" aria-label="${spDateLong(date)}${pct === 100 ? ", тренировка выполнена" : planned(date) ? `, тренировка ${pct}%` : ""}">${Number(date.slice(8))}${pct > 0 && pct < 100 ? `<em style="--p:${pct}%"></em>` : ""}${marks}</button>`;
  }).join("");
  return `<section class="sp-card sp-calendar"><div class="sp-cal-head"><button class="icon-button" type="button" data-action="sp-weeks" data-d="-1" aria-label="Неделя назад">${icon("left")}</button><div><small>4 недели</small><b>${first === last ? first : `${first} — ${last}`} <em>${dates[27].slice(0, 4)}</em></b></div><button class="icon-button" type="button" data-action="sp-weeks" data-d="1" aria-label="Неделя вперёд">${icon("right")}</button></div>
    <div class="sp-weekdays">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map(d => `<span>${d}</span>`).join("")}</div>
    <div class="sp-month" data-sp-swipe>${cells}</div>
    <div class="sp-cal-foot"><span class="sp-legend"><i class="done"></i>Выполнено<i class="missed"></i>Пропуск<i class="test"></i>Тест<i class="warm"></i>Разминка<i class="shower"></i>Душ</span>${s.date !== today ? `<button class="text-action" type="button" data-action="sp-today">Сегодня</button>` : ""}</div></section>`;
}

// Серия, которая «сгорит»: сегодня ещё не отмечено, а вчерашняя серия стоит.
function spStreak(entries, date, total = 1) {
  const C = SP();
  const count = from => { let n = 0, cursor = from; while (C.habitDone(entries[cursor], total) >= total) { n++; cursor = C.offsetDateKey(cursor, -1); } return n; };
  const done = C.habitDone(entries[date], total);
  if (done >= total) return { days: count(date), atRisk: false, done, total };
  const days = count(C.offsetDateKey(date, -1));
  const started = date === C.todayKey() && new Date().getHours() >= C.DAY_START_HOUR;
  return { days, atRisk: days > 0 && started, done, total };
}

function spHabitRow({ id, label, marks, date, total = 1, dayParts = false, since, reminders, editable }) {
  const s = spState(), C = SP();
  const st = spStreak(marks, date, total);
  const complete = st.done >= total;
  const open = s.open[`habit:${id}`];
  const check = complete ? icon("check", "icon-sm") : dayParts ? (st.done === 0 ? SP_ICON.sun : SP_ICON.moon) : total > 1 ? `<i class="sp-frac">${st.done}/${total}</i>` : "";
  const streak = `<span class="sp-streak ${st.atRisk ? "risk" : ""}"><b>${st.days}</b> ${st.atRisk ? `${spPlural(st.days, "день", "дня", "дней")} сгорит` : spPlural(st.days, "день", "дня", "дней")}</span>`;
  let details = "";
  if (open) {
    const stats = C.habitStats(marks, date, total);
    const began = C.habitStart(marks, since);
    const length = C.stripLength(began, date);
    const days = C.habitDays(marks, length, date, total, since);
    details = `<div class="sp-habit-more"><dl class="sp-stats"><div><dt>Сейчас</dt><dd>${stats.currentDays}</dd></div><div><dt>Рекорд</dt><dd>${stats.longestDays}</dd></div><div><dt>Всего дней</dt><dd>${stats.totalDays}</dd></div></dl>
      ${length ? spStrip(days.map(d => ({ date: d.date, state: d.state })), began) : ""}
      ${reminders?.length ? `<p class="section-note">Напоминания: ${reminders.join(", ")}</p>` : ""}
      ${editable ? `<button class="text-action" type="button" data-action="sp-habit-edit" data-id="${spEsc(id)}">Изменить</button>` : ""}</div>`;
  }
  return `<div class="sp-habit ${complete ? "done" : ""} ${open ? "open" : ""}"><div class="sp-habit-row"><button type="button" class="sp-habit-name" data-action="sp-toggle-open" data-key="habit:${spEsc(id)}" aria-expanded="${Boolean(open)}"><i class="sp-caret"></i>${spEsc(label)}</button>${streak}<button type="button" class="sp-check ${complete ? "on" : ""}" data-action="sp-habit" data-id="${spEsc(id)}" aria-pressed="${complete}" aria-label="${spEsc(label)}: ${complete ? "снять отметку" : "отметить"}">${check}</button></div>${details}</div>`;
}
function spStrip(days, began) {
  return `<div class="sp-strip-wrap"><div class="sp-strip" data-sp-strip>${days.map(d => `<span class="is-${d.state}" title="${spDateLong(d.date)}">${Number(d.date.slice(8))}</span>`).join("")}</div><small>С ${spDateLong(began)} · сегодня справа</small></div>`;
}




function spCounterRows() {
  const s = spState(), C = SP();
  const now = Date.now();
  const entries = C.activeCounters(s.state.counters || {}, now);
  return entries.map(([id, counter]) => {
    const t = C.elapsedTime(counter.startedAt, now);
    const st = C.counterStats(counter, now);
    const open = s.open[`counter:${id}`];
    const goal = st.goalDays !== undefined ? `<div class="sp-goalbar ${st.goalReached ? "done" : ""}"><i style="width:${Math.min(100, Math.round(st.currentDays / st.goalDays * 100))}%"></i><small>${st.goalReached ? `Цель ${st.goalDays} ${spPlural(st.goalDays, "день", "дня", "дней")} взята` : `${st.currentDays} из ${st.goalDays} · осталось ${st.goalRemaining}`}</small></div>` : "";
    let more = "";
    if (open) {
      const began = C.counterStart(counter), length = C.stripLength(began, C.todayKey());
      const days = C.counterDays(counter, length, C.todayKey());
      more = `<div class="sp-habit-more"><dl class="sp-stats"><div><dt>Сейчас</dt><dd>${st.currentDays}</dd></div><div><dt>Рекорд</dt><dd>${st.longestDays}</dd></div><div><dt>Срывов</dt><dd>${st.slips}</dd></div></dl>${length ? spStrip(days.map(d => ({ date: d.date, state: d.state })), began) : ""}
        <div class="sp-row-actions"><button class="text-action" type="button" data-action="sp-counter-edit" data-id="${spEsc(id)}">Изменить</button><button class="text-action danger" type="button" data-action="sp-relapse-ask" data-id="${spEsc(id)}">Сорвался</button></div></div>`;
    }
    return `<div class="sp-counter ${open ? "open" : ""}"><button type="button" class="sp-counter-row" data-action="sp-toggle-open" data-key="counter:${spEsc(id)}" aria-expanded="${Boolean(open)}"><span><strong><i class="sp-caret"></i>${spEsc(counter.name)}</strong><small>С ${new Date(counter.startedAt).toLocaleDateString("ru-RU")}</small></span><span class="sp-clock"><b>${t.days} <small>${spPlural(t.days, "день", "дня", "дней")}</small></b><span data-sp-clock="${spEsc(counter.startedAt)}">${[t.hours, t.minutes, t.seconds].map(n => String(n).padStart(2, "0")).join(":")}</span></span></button>${goal}${more}</div>`;
  }).join("");
}
setInterval(() => {
  if (ui.page !== "sport" || !SP()) return;
  for (const el of document.querySelectorAll("[data-sp-clock]")) {
    const t = SP().elapsedTime(el.dataset.spClock);
    el.textContent = [t.hours, t.minutes, t.seconds].map(n => String(n).padStart(2, "0")).join(":");
  }
}, 1000);

function spTestCard(options, date) {
  const s = spState(), C = SP();
  const chosen = C.selectedOption(options, date, "test", s.state);
  if (!chosen) return "";
  const readOnly = date > C.todayKey() || Boolean(chosen.historyOnly);
  const dates = C.measurementFields(s.state).flatMap(f => C.measurementHistory(s.state, f.id).map(r => r.recordedAt.slice(0, 10)));
  const last = dates.length ? dates.reduce((a, b) => (b > a ? b : a)) : null;
  const ago = last ? Math.round((Date.parse(`${C.todayKey()}T12:00:00Z`) - Date.parse(`${last}T12:00:00Z`)) / 86400000) : null;
  return `<section class="sp-card sp-test"><p class="sp-kicker">Контрольная точка</p><h2>${spEsc(chosen.plan.title)}</h2>${chosen.plan.focus ? `<p class="section-note">${spEsc(chosen.plan.focus)}</p>` : ""}
    <ol class="sp-steps-list">${chosen.plan.exercises.map(e => `<li><span>${spEsc(e.name)}</span><b>${spEsc(e.sets_reps)}</b></li>`).join("")}</ol>
    <button class="ghost-button sp-wide" type="button" data-action="sp-tab" data-tab="goals" ${readOnly ? "disabled" : ""}>${readOnly ? "Тест по плану" : "Записать результаты"}</button>
    <div class="sp-test-measure"><span><strong>Обхваты и вес</strong><small>${ago === null ? "Ещё ни разу не записаны" : ago <= 0 ? "Записаны сегодня" : `Последний раз ${ago} ${spPlural(ago, "день", "дня", "дней")} назад`}</small></span><button class="text-action" type="button" data-action="sp-profile-section" data-section="body" ${readOnly ? "disabled" : ""}>Записать</button></div></section>`;
}

// ------------------------------------------------------------ окна «Сегодня»

SP_SHEETS.habit = sheet => {
  const s = spState(), C = SP();
  const habit = sheet.id ? s.state.customHabits?.[sheet.id] : null;
  sheet.draft ||= { name: habit?.name || "", reminders: habit ? C.habitReminders(habit).map(r => r.time) : [], notify: habit ? C.habitNotifies(habit) : true, deliveryMode:habit?.deliveryMode || (habit?.notify===false?'off':'') };
  const d = sheet.draft;
  const archived = sheet.id ? [] : Object.entries(s.state.customHabits || {}).filter(([, h]) => h.archived);
  return { title: "Ежедневная привычка", body: `<form data-sp-form="habit"><label class="field">Название<input name="name" maxlength="60" required value="${spEsc(d.name)}" placeholder="Например, читать 20 минут"></label>
    <p class="sp-kicker">Напоминания</p>${d.reminders.length ? "" : `<p class="section-note">Без напоминаний. Можно добавить, например, утро и вечер.</p>`}
    ${d.reminders.map((time, i) => `<div class="sp-reminder"><input type="time" name="r${i}" value="${spEsc(time)}" required aria-label="Напоминание ${i + 1}"><button class="text-action danger" type="button" data-action="sp-habit-rem-del" data-i="${i}">Убрать</button></div>`).join("")}
    ${d.reminders.length < C.MAX_REMINDERS ? `<button class="text-action" type="button" data-action="sp-habit-rem-add">+ Добавить напоминание</button>` : ""}
    <label class="field">Уведомления<select name="deliveryMode">${[['','Как в настройках Flow'],['digest','В утренней сводке'],['timed','По расписанию'],['off','Не напоминать']].map(([key,label])=>`<option value="${key}" ${d.deliveryMode===key?'selected':''}>${label}</option>`).join('')}</select></label>
    <p class="section-note">Пояс: ${spEsc(C.notificationSettings(s.state.notificationSettings).timeZone)}. Каждое срабатывает раз в день, если привычка ещё не отмечена.</p>
    <div class="sheet-actions">${sheet.id ? `<button class="ghost-button" type="button" data-action="sp-archive" data-field="customHabits" data-id="${spEsc(sheet.id)}" data-value="1">В архив</button>` : ""}<button class="primary-button" type="submit">Сохранить</button></div></form>
    ${archived.length ? `<div class="sp-archive"><p class="sp-kicker">Архив</p>${archived.map(([id, h]) => `<div><span>${spEsc(h.name)}</span><button class="text-action" type="button" data-action="sp-archive" data-field="customHabits" data-id="${spEsc(id)}" data-value="0">Вернуть</button></div>`).join("")}</div>` : ""}` };
};
function spHabitDraftFromForm() {
  const form = document.querySelector('[data-sp-form="habit"]'), sheet = spState().sheet;
  if (!form || !sheet?.draft) return;
  sheet.draft.name = form.elements.name.value;
  sheet.draft.reminders = sheet.draft.reminders.map((_, i) => form.elements[`r${i}`]?.value || "");
  if(form.elements.deliveryMode){sheet.draft.deliveryMode=form.elements.deliveryMode.value;sheet.draft.notify=sheet.draft.deliveryMode!=='off';}
}
SP_ACTIONS["sp-habit-rem-add"] = () => { spHabitDraftFromForm(); const d = spState().sheet.draft; d.reminders.push(d.reminders.length ? "20:00" : "09:00"); render(); };
SP_ACTIONS["sp-habit-rem-del"] = control => { spHabitDraftFromForm(); spState().sheet.draft.reminders.splice(Number(control.dataset.i), 1); render(); };
SP_FORMS.habit = form => {
  const s = spState(), C = SP(), sheet = s.sheet;
  if (sheet?.kind !== 'habit' || form !== document.querySelector('[data-sp-form="habit"]')) return;
  spHabitDraftFromForm();
  const d = sheet.draft, name = d.name.trim();
  if (!name) return spSheetError("Введите название.");
  if (d.deliveryMode === 'timed' && !d.reminders.length) return spSheetError("Добавьте время или выберите «Не напоминать».");
  if (d.reminders.some(t => !C.validReminderTime(t))) return spSheetError("Проверьте время напоминаний.");
  if (new Set(d.reminders).size !== d.reminders.length) return spSheetError("Два напоминания на одно время — уберите повтор.");
  const key = sheet.id || crypto.randomUUID();
  const taken = ["контрастный душ", "утренняя разминка"].includes(name.toLocaleLowerCase()) || Object.entries(s.state.customHabits || {}).some(([id, h]) => id !== key && h.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (taken) return spSheetError("Такая привычка уже есть, в том числе в архиве.");
  const reminders = [...d.reminders].sort().map(time => ({ time }));
  const runtime = window.flowSportRuntime, lease = runtime?.capture();
  const sameForm = () => window.flowSportRuntime === runtime && (!runtime || (lease ? runtime.current(lease) : runtime.capture() === lease)) && spState() === s && s.sheet === sheet;
  const failed = error => {
    if (!sameForm()) return;
    spSheetError(error?.message === 'outbox_storage' ? 'Не хватает места. Освободите память и повторите.'
      : error?.message === 'sport_owner_not_ready' || error?.message === 'sport_owner_changed' ? 'Аккаунт пока не готов. Откройте Flow в своём аккаунте и повторите.'
      : 'Не удалось сохранить. Проверьте данные и повторите.');
  };
  try {
    let next;
    const saving = spUpdate(prev => {
      const { reminder: _old, notify: _quiet, ...rest } = prev.customHabits?.[key] || {};
      next = { ...prev, customHabits: { ...prev.customHabits, [key]: { ...rest, name, createdOn: prev.customHabits?.[key]?.createdOn || C.todayKey(), reminders, deliveryMode:d.deliveryMode || undefined, ...(d.notify ? {} : { notify: false }) } } };
      return next;
    });
    // spUpdate accepts state only after persisting the outbox, before any network ACK.
    const accepted = next && s.state === next;
    if (accepted && sameForm()) { s.sheet = null; s.sheetError = ''; render(); }
    return saving.catch(error => { if (!accepted) failed(error); });
  } catch (error) { failed(error); }
};

SP_SHEETS.counter = sheet => {
  const s = spState(), C = SP();
  const counter = sheet.id ? s.state.counters?.[sheet.id] : null;
  const archived = sheet.id ? [] : Object.entries(s.state.counters || {}).filter(([, c]) => c.archived);
  return { title: "Счётчик времени", body: `<form data-sp-form="counter"><label class="field">Название<input name="name" maxlength="60" required value="${spEsc(counter?.name || "")}" placeholder="Например, не курю"></label>
    <label class="field">Дата и время начала<input type="datetime-local" name="date" required max="${C.localDateTimeValue()}" value="${C.localDateTimeValue(counter?.startedAt)}"></label>
    <div class="field-row"><label class="field">Цель, дней<input type="number" name="goal" min="1" max="3650" inputmode="numeric" placeholder="например, 30" value="${counter?.goalDays || ""}"></label><label class="field">Поздравлять каждые, дней<input type="number" name="every" min="1" max="3650" inputmode="numeric" placeholder="например, 100" value="${counter?.milestoneEvery || ""}"></label></div>
    <p class="section-note">Цель — полоса прогресса под счётчиком. Поздравление — сообщение в Telegram на каждой такой отметке текущей серии. Оба необязательны.</p>
    <div class="sheet-actions">${sheet.id ? `<button class="ghost-button" type="button" data-action="sp-archive" data-field="counters" data-id="${spEsc(sheet.id)}" data-value="1">В архив</button>` : ""}<button class="primary-button" type="submit">Сохранить</button></div></form>
    ${archived.length ? `<div class="sp-archive"><p class="sp-kicker">Архив</p>${archived.map(([id, c]) => `<div><span>${spEsc(c.name)}</span><button class="text-action" type="button" data-action="sp-archive" data-field="counters" data-id="${spEsc(id)}" data-value="0">Вернуть</button></div>`).join("")}</div>` : ""}` };
};
SP_FORMS.counter = form => {
  const s = spState(), sheet = s.sheet;
  const name = form.elements.name.value.trim();
  if (!name) return spSheetError("Введите название.");
  const start = new Date(form.elements.date.value).getTime();
  if (!Number.isFinite(start) || start > Date.now()) return spSheetError("Выберите дату и время в прошлом или сейчас.");
  const days = value => { if (!value.trim()) return null; const n = Number(value); return Number.isInteger(n) && n > 0 && n <= 3650 ? n : undefined; };
  const goalDays = days(form.elements.goal.value), milestoneEvery = days(form.elements.every.value);
  if (goalDays === undefined) return spSheetError("Цель — целое число дней от 1 до 3650.");
  if (milestoneEvery === undefined) return spSheetError("Шаг поздравлений — целое число дней от 1 до 3650.");
  const key = sheet.id || crypto.randomUUID();
  spUpdate(prev => ({ ...prev, counters: { ...prev.counters, [key]: { ...prev.counters?.[key], name, startedAt: new Date(start).toISOString(), goalDays: goalDays ?? undefined, milestoneEvery: milestoneEvery ?? undefined } } })).catch(() => {});
  spClose();
};
SP_SHEETS.relapse = sheet => {
  const counter = spState().state.counters?.[sheet.id];
  return counter && { title: "Отметить срыв?", body: `<p class="section-note">«${spEsc(counter.name)}»: сегодняшний день станет красным в ленте, а отсчёт начнётся заново. Рекорд и прошлые дни останутся в истории.</p><div class="sheet-actions"><button class="ghost-button" type="button" data-action="sp-close">Отмена</button><button class="primary-button danger-button" type="button" data-action="sp-relapse" data-id="${spEsc(sheet.id)}">Да, сорвался</button></div>` };
};

SP_SHEETS.wake = sheet => {
  const C = SP();
  const current = spState().state.wakeups?.[sheet.date];
  const now = C.currentTimeValue();
  return { title: sheet.date === C.todayKey() ? "Во сколько вы проснулись?" : `Подъём · ${spDateShort(sheet.date)}`, body: `<form data-sp-form="wake">${sheet.asked ? `<p class="section-note">Отмечается один раз в день. Спрашиваю при первом открытии после ${String(C.WAKE_PROMPT_HOUR).padStart(2, "0")}:00.</p>` : ""}<label class="field">Время подъёма<input type="time" name="time" required value="${spEsc(current || now)}"></label><div class="sheet-actions"><button class="ghost-button" type="button" data-action="sp-close">Не сейчас</button><button class="primary-button" type="submit">Сохранить</button></div></form>` };
};
SP_FORMS.wake = form => {
  const s = spState(), C = SP(), date = s.sheet.date, time = form.elements.time.value;
  if (C.minutesOf(time) === null) return spSheetError("Время в формате ЧЧ:ММ.");
  spUpdate(prev => ({ ...prev, wakeups: { ...prev.wakeups, [date]: time } })).catch(() => {});
  spClose();
};
SP_SHEETS["wake-log"] = () => {
  const C = SP(), state = spState().state;
  const points = C.wakeSeries(state, 14);
  const logged = points.filter(p => p.minutes !== null).map(p => p.minutes);
  const average = C.wakeAverage(points);
  const low = logged.length ? Math.min(...logged) - 45 : 300, high = logged.length ? Math.max(...logged) + 45 : 600;
  const span = Math.max(60, high - low);
  const bars = points.map(p => `<span class="${p.minutes === null ? "empty" : ""}"><i>${p.minutes !== null ? `<b style="top:${Math.min(92, Math.max(0, (p.minutes - low) / span * 100))}%"></b>` : ""}</i><small>${C.weekdayLabel(p.date)}</small></span>`).join("");
  const rows = C.wakeSeries(state, 30).slice().reverse().map(p => `<button type="button" class="sp-list-row ${p.time ? "" : "muted"}" data-action="sp-wake-edit" data-date="${p.date}"><span>${spDateShort(p.date)} <small>${C.weekdayLabel(p.date)}</small></span><b>${p.time || "—"}</b></button>`).join("");
  return { title: "Подъёмы", body: `<div class="sp-wake"><span class="sp-wake-sum"><b>${average === null ? "—" : C.formatMinutes(average)}</b><small>в среднем за 14 дней</small></span><span class="sp-wake-bars">${bars}</span></div><p class="section-note">Нажмите на день, чтобы поставить или исправить время.</p><div class="sp-list">${rows}</div>` };
};

// ------------------------------------------------------------ плитка на «Плане»

/** Спорт на главном экране: тренировка дня и привычки — там, куда смотрят каждый день. */
function spHomeTile() {
  const s = spState();
  if (!SP()) return "";
  if (!s.state) { spLoad(document.documentElement.dataset.flowDesign==='magic'&&ui.page==='today'); return ""; }
  const C = SP(), today = C.todayKey();
  const { visible } = spOptions();
  const workout = C.selectedOption(visible, today, "main", s.state);
  const habits = 1 + Object.values(s.state.customHabits || {}).filter(h => !h.archived && h.createdOn <= today).length;
  const marked = (s.state.showers?.[today] ? 1 : 0) + Object.entries(s.state.customHabits || {}).filter(([id, h]) => !h.archived && h.createdOn <= today && C.habitDone(s.state.habitChecks?.[id]?.[today], C.habitTarget(h)) >= C.habitTarget(h)).length;
  const pct = workout ? C.optionCompletion(workout, s.state) : null;
  const title = workout ? `${workout.plan.title}${pct === 100 ? " · готово" : pct ? ` · ${pct}%` : ""}` : visible.length ? "День отдыха" : "Добавьте программу";
  return `<section class="section"><button type="button" class="en-home ${pct === 100 ? "done" : ""}" data-action="sp-home"><span class="en-step-ic">${SP_ICON.dumbbell}</span><span class="en-home-text"><small>Спорт</small><b>${spEsc(title)}</b><span>Привычки ${marked} из ${habits}</span></span>${icon("arrow", "icon-sm")}</button></section>`;
}

// ------------------------------------------------------------ действия

Object.assign(SP_ACTIONS, {
  "sp-tab": control => { const s = spState(); s.tab = control.dataset.tab; s.sheet = null; if (s.tab === "history") window.SportHistory?.invalidate(); render(); window.scrollTo({ top: 0 }); },
  "sp-home": () => { spState().tab = "today"; navigate("sport"); render(); },
  "sp-close": () => spClose(),
  "sp-date": control => { if (spTimerGuard()) return; const s = spState(); s.date = control.dataset.date; render(); },
  "sp-today": () => { if (spTimerGuard()) return; const s = spState(), C = SP(); s.date = C.todayKey(); s.weekStart = C.startOfWeekKey(s.date); render(); },
  "sp-week-shift": control => { if (spTimerGuard()) return; const s = spState(), C = SP(); s.date = C.offsetDateKey(s.date, Number(control.dataset.d) * 7); s.weekStart = C.startOfWeekKey(s.date); render(); },
  "sp-month": () => { const s = spState(); s.monthOpen = !s.monthOpen; s.weekStart = SP().startOfWeekKey(s.date); render(); },
  "sp-start-day": control => {
    const option = spOptions().visible.find(o => o.key === control.dataset.key);
    if (!option) return;
    const s = spState(), C = SP();
    spTimerRegister(option, option.date > C.todayKey() || Boolean(option.historyOnly), Boolean(s.state.workouts?.[option.key]));
    spTimer.runner = true; spTimer.dismissed = false; spOverlay(true);
  },
  "sp-weeks": control => { const s = spState(); s.weekStart = SP().offsetDateKey(s.weekStart, Number(control.dataset.d) * 7); render(); },
  "sp-toggle-open": control => { const s = spState(), key = control.dataset.key; s.open[key] = !s.open[key]; render(); },
  "sp-habit": control => {
    const s = spState(), C = SP(), id = control.dataset.id, date = s.date;
    if (id === "shower") spUpdate(prev => ({ ...prev, showers: { ...prev.showers, [date]: !prev.showers[date] } })).catch(() => {});
    else spUpdate(prev => ({ ...prev, habitChecks: { ...prev.habitChecks, [id]: { ...prev.habitChecks?.[id], [date]: C.nextHabitMark(prev.habitChecks?.[id]?.[date], C.habitTarget(prev.customHabits?.[id] || {})) } } })).catch(() => {});
  },
  "sp-warmup": () => { const date = spState().date; spUpdate(prev => ({ ...prev, warmups: { ...prev.warmups, [date]: !prev.warmups?.[date] } })).catch(() => {}); },
  "sp-habit-new": () => spOpen("habit"),
  "sp-habit-edit": control => spOpen("habit", { id: control.dataset.id }),
  "sp-counter-new": () => spOpen("counter"),
  "sp-counter-edit": control => spOpen("counter", { id: control.dataset.id }),
  "sp-relapse-ask": control => spOpen("relapse", { id: control.dataset.id }),
  "sp-relapse": control => {
    const id = control.dataset.id, C = SP();
    spUpdate(prev => prev.counters?.[id] ? { ...prev, counters: { ...prev.counters, [id]: C.withRelapse(prev.counters[id], C.todayKey()) } } : prev).catch(() => {});
    spClose();
  },
  "sp-archive": control => {
    const field = control.dataset.field, id = control.dataset.id, value = control.dataset.value === "1";
    spUpdate(prev => ({ ...prev, [field]: { ...prev[field], [id]: { ...prev[field]?.[id], archived: value } } })).catch(() => {});
    if (value) spClose(); else render();
  },
  "sp-wake-log": () => spOpen("wake-log"),
  "sp-wake-edit": control => spOpen("wake", { date: control.dataset.date }),
});

SP_ACTIONS["sp-load-retry"] = () => {
  const s = spState();
  if (s.loading) return;
  s.error = "";
  spLoad();
  spRerender(true);
};

function sportAction(action, control, event) {
  if (!action.startsWith("sp-")) return false;
  if (action === "sp-backdrop") { if (event?.target === control) spClose(); return true; }
  const handler = SP_ACTIONS[action];
  if (!handler) return false;
  if (!SP()) { toast("Модуль спорта не загрузился"); return true; }
  handler(control, event);
  return true;
}
document.addEventListener("submit", event => {
  const form = event.target.closest?.("[data-sp-form]");
  if (!form) return;
  event.preventDefault(); event.stopImmediatePropagation();
  SP_FORMS[form.dataset.spForm]?.(form, event);
}, true);

// Свайп по календарю — неделя вперёд/назад, как в WooSport.
let spSwipe = null;
document.addEventListener("pointerdown", event => { if (event.target.closest?.("[data-sp-swipe]")) spSwipe = { x: event.clientX, y: event.clientY }; });
document.addEventListener("pointerup", event => {
  if (!spSwipe) return;
  const dx = event.clientX - spSwipe.x, dy = event.clientY - spSwipe.y;
  spSwipe = null;
  if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.35) {
    const s = spState(); s.weekStart = SP().offsetDateKey(s.weekStart, dx < 0 ? 7 : -7);
    spSwipeIgnore = Date.now();
    render();
  }
});
let spSwipeIgnore = 0;
document.addEventListener("click", event => { if (Date.now() - spSwipeIgnore < 250 && event.target.closest?.("[data-sp-swipe]")) { event.stopPropagation(); event.preventDefault(); } }, true);
// Лента дней открывается на сегодняшнем краю.
new MutationObserver(() => { for (const el of document.querySelectorAll("[data-sp-strip]:not([data-scrolled])")) { el.dataset.scrolled = "1"; el.scrollLeft = el.scrollWidth; } })
  .observe(document.documentElement, { childList: true, subtree: true });

