// Обложки фильмов и фото рецептов без «проявления» при каждом показе.
// Адрес, который уже показывался (в том числе в прошлых запусках), рисуется сразу как загруженный:
// без буквы-заглушки, с синхронной расшифровкой. Сам файл отдаёт кэш сервис-воркера (app2/sw.js).
// Обложки библиотеки заранее подкачиваются в фоне, пока телефон свободен.
const KEY = 'flow-glow-shown-images-v1';
const LIMIT = 900;
const shown = new Set();
try { for (const url of JSON.parse(localStorage.getItem(KEY) || '[]')) if (typeof url === 'string') shown.add(url); } catch {}

let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify([...shown].slice(-LIMIT))); } catch {}
  }, 1500);
}
const absolute = url => { try { return new URL(url, document.baseURI).href; } catch { return ''; } };

export const imageShown = url => !!url && shown.has(absolute(url));
function remember(url) {
  const key = absolute(url);
  if (!key) return;
  shown.delete(key);
  shown.add(key);
  save();
}
function forget(url) {
  if (shown.delete(absolute(url))) save();
}

// Атрибуты <img>: показанное — сразу и целиком, новое — лениво.
export const imageLoading = url => imageShown(url) ? 'loading="eager" decoding="sync"' : 'loading="lazy" decoding="async"';

window.glowImageShown = image => {
  remember(image.src);
  image.parentElement?.classList.add('has-img');
};
window.glowImageFailed = image => {
  forget(image.src);
  image.parentElement?.classList.remove('has-img', 'shown');
  image.remove();
};

const queued = new Set();
const queue = [];
let running = 0;
const idle = window.requestIdleCallback ? callback => requestIdleCallback(callback, { timeout: 1500 }) : callback => setTimeout(callback, 120);
function pump() {
  if (document.hidden) return;
  while (running < 3 && queue.length) {
    const url = queue.shift();
    if (shown.has(url)) continue;
    running++;
    idle(() => {
      if (document.hidden) {
        running--;
        queue.unshift(url);
        return;
      }
      const image = new Image();
      image.decoding = 'async';
      image.referrerPolicy = 'no-referrer';
      image.onload = image.onerror = () => {
        running--;
        if (image.naturalWidth) remember(url);
        pump();
      };
      image.src = url;
    });
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && queue.length) pump(); });
// Фоновая подкачка: не при экономии трафика, по три файла за раз, только в свободное время.
export function warmImages(urls) {
  if (navigator.connection?.saveData) return;
  for (const url of urls) {
    const key = url && absolute(url);
    if (!key || queued.has(key) || shown.has(key)) continue;
    queued.add(key);
    queue.push(key);
  }
  pump();
}
