// «Монстера, горшок восемнадцать, на кухне, светло, поливала три дня назад» → поля растения.
const NUMBERS = { ноль: 0, один: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10, одиннадцать: 11, двенадцать: 12,
  тринадцать: 13, четырнадцать: 14, пятнадцать: 15, шестнадцать: 16, семнадцать: 17, восемнадцать: 18, девятнадцать: 19, двадцать: 20, тридцать: 30, сорок: 40, пятьдесят: 50 };
const SPOTS = [['кухн', 'Кухня'], ['спальн', 'Спальня'], ['гостин', 'Гостиная'], ['в зале', 'Гостиная'], ['ванн', 'Ванная'], ['детск', 'Детская'], ['кабинет', 'Кабинет'],
  ['коридор', 'Коридор'], ['прихож', 'Прихожая'], ['балкон', 'Балкон'], ['лодж', 'Балкон'], ['офис', 'Офис'], ['в комнат', 'Комната']];
const LIGHTS = [['lamp', /фитоламп|под ламп/], ['dark', /далеко от окна|темн|в тени|в глубине/], ['half', /полутен|северн/], ['sun', /прям\S* солнц|на солнц|солнечн|южн/],
  ['bright', /светл|у окна|около окна|возле окна|рядом с окном|подоконник|восточн|западн|ярк/]];
const plain = text => text.toLocaleLowerCase('ru').replaceAll('ё', 'е');
const words = text => plain(text).match(/[а-яa-z]+/g) || [];
const stem = word => word.slice(0, Math.max(4, word.length - 2));
const same = (spoken, word) => spoken === word || Math.min(spoken.length, word.length) >= 4 && (spoken.startsWith(stem(word)) || word.startsWith(stem(spoken))) && Math.abs(spoken.length - word.length) < 4;

function numbers(text) {
  const parts = plain(text).split(/(\s+|[,.;!?])/), out = [];
  for (const part of parts) {
    const value = Object.hasOwn(NUMBERS, part) ? NUMBERS[part] : null;
    if (value === null) { out.push(part); continue; }
    const before = out.at(-2);
    if (typeof before === 'number' && before >= 20 && before % 10 === 0 && value < 10 && value > 0) out.splice(-2, 2, before + value);
    else out.push(value);
  }
  return out.join('');
}

export function findSpecies(text, species) {
  const spoken = words(text);
  let best = null, top = 0;
  species.forEach((item, index) => {
    if (item.id.startsWith('other_')) return;
    const heard = word => spoken.some(part => same(part, word));
    const [first, ...rest] = words(item.name);
    let score = heard(first) ? 2 + rest.filter(heard).length * 2 : 0;
    for (const alias of item.also.split(',')) {
      const list = words(alias);
      if (list.length && list.every(heard)) score = Math.max(score, 2.5 + list.length);
    }
    score -= index / 1000; // при равенстве — более привычный вид, он в каталоге выше
    if (score > top) { top = score; best = item; }
  });
  return top > 1 ? best : null;
}

export function parsePlant(text, species) {
  const result = {}, said = numbers(text);
  const kind = findSpecies(text, species);
  if (kind) result.species = kind.id;
  const pot = said.match(/(?:горш\S*|диаметр\S*|размер\S*)\D{0,24}?(\d{1,2}(?:[.,]5)?)/) || said.match(/(\d{1,2}(?:[.,]5)?)\s*(?:см|сантим)/);
  const size = pot && Number(pot[1].replace(',', '.'));
  if (size >= 4 && size <= 80) result.pot = size;
  const light = LIGHTS.find(([, test]) => test.test(said));
  if (light) result.light = light[0];
  const spot = SPOTS.find(([part]) => said.includes(part));
  if (spot) result.spot = spot[1];
  if (spot?.[1] === 'Балкон') result.balcony = true;
  if (/глин|терракот/.test(said)) result.clay = true;
  if (/без (?:отверст|дыр)|нет (?:отверст|дыр)/.test(said)) result.holes = false;
  const ago = said.match(/(\d{1,2})\s*(?:дн|ден)\S*\s*(?:назад|тому)/);
  if (ago) result.watered = Number(ago[1]);
  else if (/позавчера/.test(said)) result.watered = 2;
  else if (/вчера/.test(said)) result.watered = 1;
  else if (/2 недели назад/.test(said)) result.watered = 14;
  else if (/недел\S* назад/.test(said)) result.watered = 7;
  else if (/сегодня|только что/.test(said)) result.watered = 0;
  const name = text.match(/(?:зовут|назов[её]м|назови|по имени)\s+(?:е[её]|его\s+)?\s*([А-ЯЁа-яёA-Za-z-]{2,30})/i);
  if (name) result.name = name[1][0].toLocaleUpperCase('ru') + name[1].slice(1);
  return result;
}
