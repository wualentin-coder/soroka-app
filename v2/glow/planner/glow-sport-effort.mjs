/* Подбор веса прямо в тренировке: после подхода один вопрос о запасе повторов.
   В базе запас хранится как 0–3, поэтому ответы пишутся так: тяжело → 1, в самый раз → 2, легко → 3. */
export const EFFORT = [[1, '0–1', 'тяжело'], [2, '2–3', 'в самый раз'], [3, '4+', 'легко']];
const half = value => Math.round(value / 2.5) * 2.5;

/** Weight for the next set. A quarter up when it was easy, a fifth down when it was hard. */
export function nextWeight(weight, rir, { id = '', cap = null } = {}) {
  if (!(weight > 0) || rir === 2) return weight;
  const plates = !/^db_/.test(id), step = plates ? 2.5 : 1;
  const wanted = weight * (rir === 3 ? 1.25 : .8);
  const rounded = plates ? half(wanted) : Math.round(wanted);
  const next = rir === 3 ? Math.max(weight + step, rounded) : Math.min(weight - step, rounded);
  const least = /^bb_/.test(id) ? Math.min(weight, 20) : step;
  return Math.min(!plates && cap ? Math.max(cap, weight) : Infinity, Math.max(Math.min(weight, least), next));
}

/** A band has no kilograms: the answer tells which band to take next time. */
export const isBand = exercise => /^band_/.test(exercise.exercise_id || '');

/** Ask after a loaded set: every set while the weight is being found, then only after the last one. */
export function asksEffort({ exercise, setIndex, known, answers, last }) {
  const band = isBand(exercise);
  if (exercise.mode !== 'reps' || (!exercise.load && !band) || (exercise.sides === 2 && setIndex % 2)) return false;
  return last || (!band && !known && !answers.includes(2));
}

export function effortLine({ rir, weight, next, last, unit, dumbbell, band }) {
  if (rir == null) return '';
  if (band) return ['', 'В следующий раз возьми резинку мягче', 'Натяжение подошло', 'В следующий раз возьми резинку туже'][rir] || '';
  const kg = value => String(value).replace('.', ',') + ' ' + unit;
  if (rir === 2) return `Вес подошёл: ${kg(weight)}`;
  if (rir === 3) return next > weight ? last ? 'В следующий раз вес будет больше' : `Дальше бери ${kg(next)}`
    : dumbbell ? 'Тяжелее гантели нет. Делай больше повторов' : `Оставь ${kg(weight)}`;
  return last ? 'В следующий раз вес не вырастет' : next < weight ? `Дальше бери ${kg(next)}` : 'Вес уже самый маленький. Делай меньше повторов';
}
