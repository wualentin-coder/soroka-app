// Правки списков, которые ещё не подтвердил сервер. Лежат в памяти телефона, поэтому переживают
// обрыв связи и закрытие приложения. Хранится не список целиком, а правки отдельных пунктов:
// их можно наложить на любой свежий снимок и не стереть то, что добавили с другого устройства.
const prefix = 'flow-list-queue-v1:';
const last = 'flow-list-queue-last-v1';
const clone = value => structuredClone(value);
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isScope = value => /^[a-f0-9]{64}$/.test(value || '');

export const listItems = record => {
  const items = record?.packing && typeof record.packing === 'object' ? record.packing.items : record?.items;
  return Array.isArray(items) ? items : [];
};

// Операция пункта: { add, item } — новый, { set, unset } — изменённые поля, { remove } — удалён.
function diffItems(before, after) {
  const was = new Map(before.map(item => [item.id, item]));
  const now = new Set(after.map(item => item.id));
  const ops = {};
  for (const item of after) {
    const old = was.get(item.id);
    if (!old) { ops[item.id] = { add: true, item: clone(item) }; continue; }
    const set = {}, unset = [];
    for (const key of Object.keys(item)) if (!equal(item[key], old[key])) set[key] = clone(item[key]);
    for (const key of Object.keys(old)) if (!Object.hasOwn(item, key)) unset.push(key);
    if (Object.keys(set).length || unset.length) ops[item.id] = { set, unset };
  }
  for (const item of before) if (!now.has(item.id)) ops[item.id] = { remove: true };
  return ops;
}

function assign(target, { set, unset }) {
  for (const key of unset || []) delete target[key];
  Object.assign(target, clone(set || {}));
}

function mergeOp(old, next) {
  if (!old || next.remove || next.add) return next;
  if (old.remove) return old;
  if (old.add) {
    const item = clone(old.item);
    assign(item, next);
    return { add: true, item };
  }
  const set = { ...old.set, ...next.set };
  for (const key of next.unset) delete set[key];
  return { set, unset: [...new Set([...old.unset, ...next.unset])].filter(key => !Object.hasOwn(next.set, key)) };
}

function applyTo(record, patch) {
  let items = record.items;
  if (patch.kind === 'notes') {
    if (!record.packing || typeof record.packing !== 'object') return;
    if (patch.removedKeys?.length) record.packing.removedKeys = [...new Set([...(record.packing.removedKeys || []), ...patch.removedKeys])].slice(-200);
    items = record.packing.items;
    if (!Array.isArray(items)) items = record.packing.items = [];
  } else if (!Array.isArray(items)) items = record.items = [];
  for (const [id, op] of Object.entries(patch.items)) {
    const at = items.findIndex(item => item.id === id);
    if (op.remove) { if (at >= 0) items.splice(at, 1); }
    else if (op.add) { if (at >= 0) Object.assign(items[at], clone(op.item)); else items.push(clone(op.item)); }
    // Пункта уже нет — его удалили в другом месте, отметку возвращать некуда.
    else if (at >= 0) assign(items[at], op);
  }
}

export function createListQueue(storage) {
  let scope = null, memory = null;
  const blank = owner => ({ version: 1, owner, seq: 0, lists: {} });
  function read() {
    if (!scope) return memory;
    // Память — запас на случай, когда хранилище телефона переполнено.
    if (memory) return memory;
    try {
      const value = JSON.parse(storage.getItem(prefix + scope));
      return value?.version === 1 && value.lists && typeof value.lists === 'object' ? value : null;
    } catch { return null; }
  }
  function save(value) {
    try { storage.setItem(prefix + scope, JSON.stringify(value)); memory = null; } catch { memory = value; }
  }
  return Object.freeze({
    // Без сети аккаунт узнаётся по той же подписи устройства, что и офлайн-план.
    open(owner, verified = null) {
      if (!owner) { scope = null; memory = null; return; }
      if (isScope(verified)) {
        if (scope !== verified) memory = null;
        scope = verified;
        const value = read() || blank(owner);
        if (value.owner !== owner || !value.seq) save({ ...value, owner });
        try { storage.setItem(last, scope); } catch {}
        return;
      }
      memory = null;
      try { scope = storage.getItem(last); } catch { scope = null; }
      if (!isScope(scope) || read()?.owner !== owner) scope = null;
    },
    get ready() { return !!scope; },
    get pending() { return Object.keys(read()?.lists || {}).length > 0; },
    add(kind, id, before, after) {
      const value = read();
      if (!scope || !value) return false;
      const ops = diffItems(listItems(before), listItems(after));
      const keys = kind === 'notes'
        ? (after.packing?.removedKeys || []).filter(key => !(before.packing?.removedKeys || []).includes(key)) : [];
      if (!Object.keys(ops).length && !keys.length) return true;
      const name = kind + '|' + id;
      const patch = value.lists[name] ||= { kind, id, items: {} };
      const rev = ++value.seq;
      for (const [item, op] of Object.entries(ops)) patch.items[item] = { ...mergeOp(patch.items[item], op), rev };
      if (keys.length) { patch.removedKeys = [...new Set([...(patch.removedKeys || []), ...keys])]; patch.keysRev = rev; }
      save(value);
      return true;
    },
    // Накладывает неподтверждённые правки на снимок (меняет его).
    apply(snapshot) {
      for (const patch of Object.values(read()?.lists || {})) {
        const record = (patch.kind === 'notes' ? snapshot.notes : snapshot.saved?.lists)?.find(row => row.id === patch.id);
        if (record) applyTo(record, patch);
      }
      return snapshot;
    },
    mark: () => read()?.seq || 0,
    // Подтверждено всё, что было до отметки; сделанное позже остаётся в очереди.
    settle(mark) {
      const value = read();
      if (!value) return;
      for (const [name, patch] of Object.entries(value.lists)) {
        for (const [item, op] of Object.entries(patch.items)) if (op.rev <= mark) delete patch.items[item];
        if (patch.keysRev <= mark) { delete patch.removedKeys; delete patch.keysRev; }
        if (!Object.keys(patch.items).length && !patch.removedKeys) delete value.lists[name];
      }
      save(value);
    },
  });
}
