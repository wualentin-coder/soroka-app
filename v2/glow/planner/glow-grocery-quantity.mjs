const sectionUnits = { veg: 'кг', bread: 'шт', milk: 'г', meat: 'кг', dry: 'г', spice: 'г',
  frozen: 'г', sweet: 'г', drink: 'л', home: 'шт', care: 'шт', pet: 'кг' };
const overrides = {
  'шт': 'Чеснок|Салат|Авокадо|Ананас|Яйца|Перепелиные яйца|Йогурт|Сырки|Пицца|Консервы|Готовый обед|Торт|Пелёнки',
  'г': 'Шпинат|Имбирь|Ягоды|Сухари|Сушки|Фарш|Бекон|Ветчина|Чай|Кофе|Какао|Крем|Лакомство для питомца',
  'кг': 'Мука|Сахар|Стиральный порошок',
  'л': 'Молоко|Кефир|Ряженка|Подсолнечное масло|Оливковое масло|Суп',
  'мл': 'Сливки|Соевый соус|Уксус|Средство для посуды|Зубная паста|Шампунь|Гель для душа',
  'уп': 'Хлебцы|Салфетки|Влажная туалетная бумага|Ватные диски|Пакеты для мусора|Витамины|Обезболивающее',
  'пуч': 'Зелень|Укроп',
};
const named = new Map(Object.entries(overrides).flatMap(([unit, names]) => names.split('|').map(name => [name, unit])));
export const catalogUnit = (name, section) => named.get(name) || sectionUnits[section] || 'шт';
const prefix = /^(\d+(?:[.,]\d+)?)\s*(кг|мл|шт|уп|пуч|г|л)\.?(?=$|[\s,;])\s*[,;]?\s*/iu;
export function quantity(spec, fallback) {
  const match = spec.match(prefix);
  const unit = match?.[2].toLowerCase() || fallback;
  const large = unit === 'кг' || unit === 'л';
  const base = large ? (unit === 'кг' ? 'г' : 'мл') : unit;
  const measured = base === 'г' || base === 'мл';
  const value = match ? Math.round(Number(match[1].replace(',', '.')) * (large ? 1000 : 1)) : large ? 1000 : measured ? 100 : 1;
  return { value, base, coarseStep: measured ? 100 : 10, note: match ? spec.slice(match[0].length) : spec };
}
export function quantityLabel(value, base) {
  const large = value >= 1000 && (base === 'г' || base === 'мл');
  return (large ? String(value / 1000).replace('.', ',') : value) + ' ' + (large ? (base === 'г' ? 'кг' : 'л') : base);
}

// Move just one column. An old entry such as 2 kg 345 g keeps its precision
// until the gram column moves; the first detent in either direction is on the 100 g grid.
export function turnWeight(value, kilos, ticks) {
  if (!ticks) return value;
  const kg = Math.floor(value / 1000);
  const grams = value % 1000;
  if (kilos) {
    if (kg > 100 && ticks > 0) return value;
    const nextKg = Math.max(0, Math.min(100, Math.min(kg, 101) + ticks));
    return nextKg * 1000 + grams;
  }
  const start = ticks > 0 ? Math.floor(grams / 100) : Math.ceil(grams / 100);
  const slot = ((start + ticks) % 10 + 10) % 10;
  return kg * 1000 + slot * 100;
}
