import { FACES, MATTERS, SCENES, SHAPES, foilLook, foilMini, foilStaging, foilStill, foilWorks, stillReady } from './glow-card-foil.mjs';
import { plant25DUrl } from './glow-plant-25d.mjs';
import { plantArt } from './glow-plants-art.mjs';
import { glassMatter, isLive, isToon, potOf, toonMatter } from './glow-plants-toon.mjs';

// Снимки рисует тот же холст, что и карточка. Чтобы она не дёргалась, снимки готовятся по одному и только видимые.
const jobs = new Map(), waiting = [];
let serial = 0, timer = 0;
const css = url => `url(${url})`;
// Тень под фигуркой нарисована: живая тень фильтром дорога для телефона.
const standing = url => css(url) + ',radial-gradient(closest-side,rgba(0,0,0,.55),transparent)';
const wanted = new IntersectionObserver(list => {
  for (const { target, isIntersecting } of list) if (isIntersecting) { wanted.unobserve(target); waiting.push(target); }
  drain();
}, { rootMargin: '160px' });
function drain() {
  if (timer || !waiting.length) return;
  timer = setTimeout(() => {
    timer = 0;
    if (foilStaging()) { setTimeout(drain, 400); return; }
    const place = waiting.shift(), look = jobs.get(place.dataset.still);
    jobs.delete(place.dataset.still);
    if (place.isConnected && look?.mini) { const url = foilMini(look); if (url) { keepMini(look, url); place.style.backgroundImage = standing(url); place.classList.add('on'); } }
    else if (place.isConnected && look) { place.style.backgroundImage = css(foilStill(look)); place.classList.add('on'); }
    drain();
  }, jobs.get(waiting[0].dataset.still)?.mini ? 140 : 30);
}
/** Место под снимок. Уже нарисованный появляется сразу. */
export function still(look, extra = '') {
  if (isLive(look.plant.matter)) {
    const url = plant25DUrl(look.plant?.species, look.mood, look.droop, look.wilt, look.level);
    return `<i class="plstill pl25d on ${extra}" style="background-image:${css(url)}"></i>`;
  }
  if (!foilWorks(look.plant.matter)) return `<i class="plstill ${extra}">${plantArt(look.plant, look.mood)}</i>`;
  const ready = stillReady(look);
  if (ready) return `<i class="plstill on ${extra}" style="background-image:${css(ready)}"></i>`;
  jobs.set(String(++serial), look);
  return `<i class="plstill ${extra}" data-still="${serial}"></i>`;
}
// Миниатюры лежат на телефоне по одной на растение: рисуются заново, только когда изменился вид.
const MINIS = 'flow-plant-minis';
let minis = {};
try { minis = JSON.parse(localStorage.getItem(MINIS)) || {}; } catch { /* хранилище закрыто: нарисуются заново */ }
function keepMini(look, url) {
  minis[look.id] = [look.mini, url];
  try { localStorage.setItem(MINIS, JSON.stringify(minis)); } catch { /* нет места: останется до перезапуска */ }
}
/** Оставляет миниатюры только живущих растений. */
export function trimMinis(ids) { for (const id of Object.keys(minis)) if (!ids.includes(id)) delete minis[id]; }
/** Готовая фигурка для «Плана»: пока её не рисовали в списке, стоит живой портрет. */
export function portrait(plant, ...state) {
  const known = isLive(plant.matter) ? null : minis[plant.id];
  return known?.[0].split('|')[6] === plant.matter ? known[1] : plant25DUrl(plant.species, ...state);
}
/** Маленькая фигурка растения без фона для карточки списка. */
export function mini(look) {
  if (isLive(look.plant.matter)) {
    const url = plant25DUrl(look.plant?.species, look.mood, look.droop, look.wilt, look.level);
    return `<i class="plstill plmini pl25d on" aria-hidden="true" style="background-image:${standing(url)}"></i>`;
  }
  if (!foilWorks(look.plant.matter)) return `<i class="plstill plmini" aria-hidden="true">${plantArt(look.plant, look.mood)}</i>`;
  const { species, stage, face, shape, matter, tint, scene } = look.plant, key = ['2', species, stage, face, shape, matter, tint, scene, look.droop, look.wilt, look.mood].join('|'), known = minis[look.id];
  if (known?.[0] === key) return `<i class="plstill plmini on" aria-hidden="true" style="background-image:${standing(known[1])}"></i>`;
  jobs.set(String(++serial), { ...look, mini: key });
  return `<i class="plstill plmini" aria-hidden="true" data-still="${serial}"></i>`;
}
export function fillStills(root) {
  if (jobs.size > 400) for (const key of [...jobs.keys()].slice(0, 200)) if (!document.querySelector(`[data-still="${key}"]`)) jobs.delete(key);
  root.querySelectorAll('[data-still]:not([data-seen])').forEach(place => { place.dataset.seen = '1'; wanted.observe(place); });
}
/** Одинаковый белый горшок: сравнить виды и уровни. */
export const sample = (species, stage = 9, extra = {}) => foilLook({ id: 'sample', species, species_name: '', need: 'top', kind: '', face: 'beads', tint: '#f3e9e1', scene: 'studio', shape: 'ball', matter: 'matte', stage, ...extra }, 'top', 1, 0, 'calm', .5, 0);

const TINTS = [['#f3e9e1', 'Молочный'], ['#f6c4b0', 'Персиковый'], ['#d27a55', 'Терракота'], ['#f3d27a', 'Медовый'], ['#b9cfae', 'Шалфей'], ['#a9cdea', 'Небесный'], ['#c9b6ec', 'Лавандовый'], ['#3b3f5c', 'Ночной']];
const SWATCH = { smoke: 'radial-gradient(circle at 30% 20%,#8f86ff,#24234a 45%,#17172e 70%,#4fc6e8)', clear: 'linear-gradient(130deg,#eafcff,#b9a8ff 45%,#ffd3f0 70%,#aef1ff)', foil: 'linear-gradient(115deg,#8f7bff,#ffa2ee 30%,#fff 42%,#6fe9ff 60%,#6a5cff)',
  matte: 'linear-gradient(#f7efe8,#d8c9bf)', glaze: 'linear-gradient(#5f52c8 45%,#f3e9e1 46%)', stone: 'radial-gradient(circle at 20% 30%,#f5857a 9%,#0000 10%),radial-gradient(circle at 65% 25%,#4d9e99 10%,#0000 11%),radial-gradient(circle at 85% 60%,#fac761 8%,#0000 9%),radial-gradient(circle at 40% 65%,#736bb8 9%,#0000 10%),#e8dfd8' };
const outline = (id, rows) => {
  const point = ([y, r], side) => `${22 + side * r * (id === 'cube' ? 1.12 : 1) * .32} ${4 + (y - 150) * .42}`;
  const mark = { ribs: 'M15 8v17M22 7v20M29 8v17', hexa: 'M16 5l1 23M28 5l-1 23', ears: 'M11 5l1-5 6 4M33 5l-1-5-6 4' }[id];
  return `<svg viewBox="0 -2 44 35" aria-hidden="true"><path d="M${rows.map(row => point(row, -1)).join('L')}L${rows.map(row => point(row, 1)).reverse().join('L')}Z${mark || ''}"/></svg>`;
};
const field = (title, body) => `<div class="plfield"><h3>${title}</h3>${body}</div>`;
const pick = (plant, key, id, name, inside, kind = '') => `<button type="button" role="radio" class="${kind}" aria-checked="${plant[key] === id}" aria-label="${name}" data-look="${key}" data-v="${id}">${inside}</button>`;
const own = (plant, key, label, known) => { const mine = /^#/.test(plant[key]) && !known; return `<label class="plown${mine ? ' on' : ''}" title="${label}"><input type="color" data-own="${key}" value="${mine ? plant[key] : '#ff9a5c'}" aria-label="${label}"></label>`; };

/** «Живой» нарисован целиком, у него меняется только фон. */
export const lookParts = plant => [['style', 'Вид'], ...(isLive(plant.matter) ? [] : [['face', 'Мордочка'], ['pot', 'Горшок']]), ['room', 'Фон']];
/** Выбор облика. Каждое нажатие сразу видно на карточке. */
export function lookPicker(plant, part) {
  const toon = isToon(plant.matter);
  if (part === 'style') return `<div class="plstyles" role="radiogroup">${[[potOf(plant.matter), 'Живой'], [glassMatter(plant.matter), 'Стекло'], [toonMatter(plant.matter), 'Рисунок']].map(([id, name]) =>
    pick(plant, 'matter', id, name, still(foilLook({ ...plant, id: 'style' + plant.id, matter: id, scene: plant.scene }, 'top', 1, 0, 'calm', .5, 0)) + `<span>${name}</span>`)).join('')}</div>`;
  if (part === 'face') {
    const faces = real => `<div class="plfaces" role="radiogroup">${FACES.filter(item => !!item[2] === real).map(([id, name]) =>
      pick(plant, 'face', id, name, still(sample('monstera', 1, { face: id, matter: toon ? plant.matter : 'glassmatte', ...(toon ? {} : { shape: 'cup' }) }), 'mug') + `<span>${name}</span>`)).join('')}</div>`;
    return toon ? faces(false) : faces(false) + field('Живые', faces(true));
  }
  if (part === 'room') return `<div class="plswatches" role="radiogroup">${Object.entries(SCENES).map(([id, [name, , dark, light]]) => pick(plant, 'scene', id, name,
    `<i style="background:${id === 'foil' ? 'linear-gradient(125deg,#a8f0ff,#b59cff 36%,#ff92d8 68%,#ffd88c)' : `linear-gradient(135deg,${light},${dark})`}"></i><span>${name}</span>`)).join('')}${own(plant, 'scene', 'Свой цвет фона')}</div>`;
  return field('Форма', `<div class="plfaces shapes" role="radiogroup">${Object.entries(SHAPES).map(([id, [name, rows]]) => pick(plant, 'shape', id, name, outline(id, rows) + `<span>${name}</span>`)).join('')}</div>`)
    + (toon ? '' : field('Материал', `<div class="plswatches" role="radiogroup">${MATTERS.map(([id, name]) => pick(plant, 'matter', glassMatter(id), name, `<i style="background:${SWATCH[id]}"></i><span>${name}</span>`)).join('')}</div>`))
    + field('Цвет', `<div class="pltints" role="radiogroup">${TINTS.map(([id, name], i) => pick(plant, 'tint', id, toon && !i ? 'Обычный' : name, `<i style="background:${toon && !i ? 'linear-gradient(135deg,#fff1d8,#ffab57 60%,#d2673f)' : id}"></i>`)).join('')}${own(plant, 'tint', 'Свой цвет горшка', TINTS.some(([id]) => id === plant.tint))}</div>`);
}
