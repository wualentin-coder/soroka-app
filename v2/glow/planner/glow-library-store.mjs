let write;
let resolveId;
let editList;
let current = null;
let revision = 0;

export const libraryScreens = ['saved', 'savedCat', 'note', 'list', 'recipe', 'mat', 'prod', 'film', 'reco', 'marathon', 'marnew'];

export function connectLibrary(commit, resolve, list) {
  write = commit;
  editList = list;
  resolveId = resolve;
}

export function setLibrary(snapshot) {
  if (!snapshot || !current) revision++;
  current = snapshot;
}

export const libraryReady = () => !!current;
export const libraryLease = () => revision;
export const rowId = id => encodeURIComponent(id);
export const fromRow = id => decodeURIComponent(id);
export const newId = () => 'local:' + crypto.randomUUID();
export const titleOf = record => String(record.title || record.name || '').trim() || 'Без названия';
export const parseLines = value => String(value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
export const palette = ['#bd8152', '#40213e'];
export const safeURL = value => {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
};
export const svgImage = svg => /^\s*<svg[\s>]/i.test(svg || '') ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) : '';
export const getCollection = (snapshot, kind) => kind === 'notes' ? snapshot?.notes : snapshot?.saved?.[kind];
export const records = kind => getCollection(current, kind) || [];
export const record = (kind, id) => records(kind).find(row => row.id === id);

// Правка пунктов списка: сразу сохраняется на телефоне и уходит на сервер, когда есть связь.
// false — очередь недоступна (например, список ещё создаётся), нужна обычная запись.
export const saveListItems = (kind, id, change) => !!current && !!editList && editList(kind, id, change);

export async function saveRecord(kind, id, change, { create = false, remove = false, groceryItems = false } = {}) {
  if (!current || !write) return false;
  const lease = revision;
  let found = false;
  const ok = await write(next => {
    const list = getCollection(next, kind);
    const index = list.findIndex(row => row.id === id || row.id === resolveId(id));
    // Изменение применяется и к экрану сразу, и повторно поверх ответа сервера (где удалённой записи уже нет).
    found ||= index >= 0 || create;
    if (remove && index >= 0) list.splice(index, 1);
    else if (index >= 0) change(list[index]);
    else if (create) {
      const row = { id };
      change(row);
      list.unshift(row);
    }
  }, null, groceryItems ? id : null);
  return ok && found && lease === revision ? resolveId(id) : false;
}

// Несколько новых записей одним сохранением (например, все фильмы марафона). Уже существующие id пропускаются.
export async function createRecords(kind, rows) {
  if (!current || !write || !rows.length) return false;
  const lease = revision;
  const ok = await write(next => {
    const list = getCollection(next, kind);
    for (const { id, fill } of rows) {
      if (list.some(row => row.id === id || row.id === resolveId(id))) continue;
      const row = { id };
      fill(row);
      list.unshift(row);
    }
  });
  return ok && lease === revision;
}

export function refreshLibraryScreen(id) {
  if (!current || curId() !== id) return;
  const screen = $('.screen[data-s="' + id + '"]');
  const scroll = screen.scrollTop;
  paint(id);
  screen.scrollTop = scroll;
}

export function openExternal(value) {
  const url = safeURL(value);
  if (!url) return false;
  if (window.Telegram?.WebApp?.initData) window.Telegram.WebApp.openLink(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}

