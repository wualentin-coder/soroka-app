import { validateFullPlannerSnapshot } from './planner-model.mjs';

const key = 'flow-glow-plan-offline-v1';
const maxAge = 60 * 86400000; // Same offline ticket window as the classic planner.
const empty = names => Object.fromEntries(names.split(' ').map(name => [name, []]));

export function createPlannerOfflineCache(storage) {
  function read(owner) {
    if (!owner) return null;
    try {
      const saved = JSON.parse(storage.getItem(key));
      if (saved?.owner !== owner || !Number.isFinite(saved.at) || Date.now() - saved.at > maxAge) return null;
      validateFullPlannerSnapshot(saved.snapshot);
      return saved.snapshot;
    } catch {
      return null;
    }
  }

  // Only authenticated, online starts can use the private snapshot. The existing
  // offline Plan stays independent of CacheStorage and contains no note bodies.
  const slot = new URL('./planner-start.bin', import.meta.url).href;
  // Only a write may open the store: opening it to read or to clear would bring back
  // the one that sign-out has just removed.
  const store = 'soroka-start-v1';
  let revision = 0;
  let writing = Promise.resolve();
  return {
    read,
    async readStart(secret) {
      if (!secret) return null;
      try {
        const response = await caches.match(slot, { cacheName: store });
        if (!response) return null;
        const bytes = new Uint8Array(await response.arrayBuffer());
        const raw = await crypto.subtle.decrypt({ name:'AES-GCM', iv:bytes.subarray(0,12) }, secret, bytes.subarray(12));
        const { at, snapshot } = JSON.parse(new TextDecoder().decode(raw));
        if (!Number.isFinite(at) || at > Date.now() || Date.now() - at > 86400000) return null;
        validateFullPlannerSnapshot(snapshot);
        return snapshot;
      } catch { return null; }
    },
    writeStart(secret, snapshot) {
      if (!secret) return;
      const version = ++revision;
      writing = writing.then(async () => {
        if (version !== revision) return;
        const cache = await caches.open(store);
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const bytes = new TextEncoder().encode(JSON.stringify({ at:Date.now(), snapshot }));
        const encrypted = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, secret, bytes);
        if (version === revision) await cache.put(slot, new Response(new Blob([iv, encrypted])));
      }).catch(() => {});
      return writing;
    },
    write(owner, canonical) {
      if (!owner) return;
      const snapshot = {
        timezone: canonical.timezone,
        tasks: canonical.tasks,
        events: canonical.events,
        projects: canonical.projects.map(({ id, name, status }) => ({ id, name, status })),
        // Списки нужны в магазине без связи. Обычные заметки сюда не попадают.
        notes: canonical.notes.filter(note => note.packing).map(({ id, title, packing, created }) => ({ id, title, packing, created })), inbox: [], metrics: [], trash: [], settings: {},
        saved: { ...empty('cards files posts links lists recipes movies products addresses'), tickets: canonical.saved.tickets, lists: canonical.saved.lists },
        finance: empty('accounts transactions transfers budgets goals debts payments rules'),
      };
      // Копия Плана вторична: в памяти телефона должно остаться место для подходов, занятий и правок.
      const room = key + ':room';
      try {
        storage.setItem(key, JSON.stringify({ owner, at: Date.now(), snapshot }));
        storage.setItem(room, ' '.repeat(262144));
      } catch { try { storage.removeItem(key); } catch {} }
      try { storage.removeItem(room); } catch {}
    },
    clear(owner) {
      revision++;
      writing = writing.then(() => caches.delete(store)).catch(() => {});
      if (read(owner)) {
        try { storage.removeItem(key); } catch {}
      }
    },
  };
}
