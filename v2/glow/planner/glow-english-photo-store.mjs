const storeName = 'associations';
let database;

function openPhotoStore() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open('flow.english.photos', 1);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore(storeName, { keyPath: ['owner', 'wordId', 'sense'] });
        store.createIndex('owner', 'owner');
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); database = null; };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    }).catch(error => { database = null; throw error; });
  }
  return database;
}

async function run(mode, query, current) {
  const db = await openPhotoStore();
  if (!current()) throw Error('Открой Английский заново');
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = query(transaction.objectStore(storeName));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error || Error('Фото не сохранилось'));
  });
}

export function readWordPhotos(owner, current) {
  return run('readonly', store => store.index('owner').getAll(owner), current);
}

export function saveWordPhoto(photo, current) {
  return run('readwrite', store => store.put(photo), current);
}

export function removeWordPhoto(owner, wordId, sense, current) {
  return run('readwrite', store => store.delete([owner, wordId, sense]), current);
}

export const wordAnswer = text => String(text || '').normalize('NFKC').trim().toLowerCase()
  .replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/[.!?]+$/, '').trimEnd();
