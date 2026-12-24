// Эпические уровни: свои названия, цвет сияния, необычные листья и частицы вокруг растения.
const dice = (i, n) => { const q = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return q - Math.floor(q); };
/** Сияние: цвет, вид частиц и названия уровней 7–10. */
const OWN = {
  monstera: ['#6dff9c', 'firefly', ['Лиана', 'Альбо', 'Цветущая альбо', 'Сердце джунглей']],
  spathiphyllum: ['#9fd4ff', 'petal', ['Серебряный букет', 'Белые паруса', 'Сенсация', 'Лунный лотос']],
  alocasia_micholitziana: ['#35ffe0', 'scale', ['Фридек', 'Чёрный бархат', 'Драконья чешуя', 'Изумрудный дракон']],
  zamioculcas: ['#b77bff', 'crystal', ['Долларовая роща', 'Рейвен', 'Ночной рейвен', 'Обсидиан']],
  ficus_elastica: ['#ff5f9a', 'petal', ['Деревце', 'Тинеке', 'Руби', 'Рубиновое древо']],
  opuntia_microdasys: ['#ffb23e', 'spark', ['Кактусовый сад', 'Санта-Рита', 'Цветущая корона', 'Солнце пустыни']],
};
export const epicOf = stage => stage >= 10 ? 1 : stage === 9 ? .78 : stage === 8 ? .6 : stage === 7 ? .45 : 0;
export const auraOf = species => OWN[species]?.[0] || '#b8ff8a';
export const formName = (species, stage) => OWN[species]?.[2][stage - 7] || '';
export const tierName = stage => stage >= 10 ? 'Легенда' : stage >= 7 ? 'Эпик' : stage >= 4 ? 'Редкое' : '';

const wave = (x, y, s) => Math.sin(x * .085 + s * 2.1) + .8 * Math.sin(y * .07 + x * .05 + s * 1.3) + .45 * Math.sin(y * .17 + s * 3) + .3 * Math.sin(x * .21 - y * .11 + s);
const ramp = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** Пёстрые листья: у каждого свой рисунок пятен. thick 0 край, 1 толща, edge расстояние до края. */
// Чешуя: ряды перекрывают друг друга, у каждой чешуйки светлый край и тёмное основание.
const scales = (c, x, y, thick) => { const h = 13, row = Math.floor(y / h), v = y / h - row, u = x / 15 + (row & 1) * .5, q = u - Math.floor(u) - .5, d = Math.hypot(q * 1.25, 1 - v); return mix(c.map(k => k * (.45 + .55 * ramp(0, .8, d))), [.45, 1, .84], .62 * ramp(.62, .86, d) * (1 - ramp(.88, 1.06, d))); };
export const VARIEGATED = {
  scaled: scales, dragon: scales,
  albo: (c, x, y, thick, edge, s) => mix(c, mix([.97, .98, .92], [.80, .88, .66], thick), ramp(-.05, .28, wave(x, y, s) + (s % 2 ? .75 : -.55) * Math.sign(x) * ramp(0, 4, Math.abs(x)))),
  tineke: (c, x, y, thick, edge, s) => { const line = 11 + 5 * Math.sin(y * .11 + s * 2) + 4 * Math.sin(y * .23 + x * .1 + s); return mix(mix([1, .97, .82], [.97, .86, .74], ramp(0, 6, edge)), mix([.56, .69, .42], [.10, .27, .16], ramp(line, line + 7, edge)), ramp(line - 3, line + 1.5, edge)); },
  ruby: (c, x, y, thick, edge, s) => { const line = 13 + 6 * Math.sin(y * .10 + s * 2) + 5 * Math.sin(y * .21 + x * .1 + s); return mix(mix([1, .80, .84], [.98, .36, .50], ramp(0, 11, edge)), mix([.42, .20, .24], [.10, .20, .13], ramp(line, line + 8, edge)), ramp(line - 3, line + 2, edge)); },
};

/** Частицы вокруг растения: светлячки, лепестки, кристаллы, чешуйки. Двигает их шейдер. */
export function auraModel(species, stage, stride) {
  const power = epicOf(stage), out = []; if (!power) return new Float32Array(0);
  const [tone, kind = 'firefly'] = OWN[species] || [auraOf(species)], n = parseInt(tone.slice(1), 16), color = [n >> 16, n >> 8 & 255, n & 255].map(v => v / 255);
  const put = (i, vertices, faces, tint, move) => { const pivot = [dice(i, 1), dice(i, 2), dice(i, 3)]; for (const k of faces) { const [p, m] = vertices[k]; out.push(...p, ...m, ...tint, ...pivot, ...move, 0, 0, 0, 99); } };
  const glow = (i, size, tint, speed) => put(i, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [[x * size, y * size, 0], [x, y, 1]]), [0, 1, 2, 0, 2, 3], tint, [speed, i % 7, 23]);
  const gem = (i, w, h, speed) => { const ring = [0, 1, 2, 3, 4].map(k => [Math.cos(k * Math.PI * .4) * w, 0, Math.sin(k * Math.PI * .4) * w]); for (const y of [-h, h]) ring.forEach((a, k) => { const b = ring[(k + 1) % 5], u = [b[0] - a[0], 0, b[2] - a[2]], v = [-a[0], y, -a[2]]; let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (m[0] * a[0] + m[2] * a[2] < 0) m = m.map(q => -q); const l = Math.hypot(...m); m = m.map(q => q / l); put(i, [[a, m], [b, m], [[0, y, 0], m]], [0, 1, 2], color, [speed, i % 7, 24]); }); };
  const flake = (i, size, tint, speed) => { const line = Array.from({ length: 11 }, (_, k) => { const t = k / 10; return [t, Math.sin(Math.PI * t ** .8) * .46]; }), v = []; for (const [t, w] of line) v.push([[-w * size, (t - .5) * size, w * size * .25], [0, 0, 1]], [[w * size, (t - .5) * size, w * size * .25], [0, 0, 1]]); put(i, v, Array.from({ length: 10 }, (_, k) => [k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2]).flat(), tint, [speed, i % 7, 25]); };
  const many = k => Math.round(k * power), light = mix(color, [1, 1, 1], .45);
  for (let i = 0; i < many(46); i++) glow(i + 1, i % 6 ? 1.6 + dice(i, 5) * 2.4 : 5 + dice(i, 6) * 3.5, i % 3 ? color : light, .10 + dice(i, 4) * .22);
  if (kind === 'crystal') for (let i = 0; i < many(11); i++) gem(i + 200, 2.6 + dice(i, 7) * 2.6, 6 + dice(i, 8) * 7, .22 + dice(i, 9) * .1);
  if (kind === 'petal') for (let i = 0; i < many(16); i++) flake(i + 300, 6 + dice(i, 7) * 5, species === 'ficus_elastica' ? (i % 2 ? [1, .42, .58] : [1, .74, .80]) : i % 3 ? [1, 1, 1] : [.78, .90, 1], .16 + dice(i, 9) * .12);
  if (kind === 'scale') for (let i = 0; i < many(15); i++) gem(i + 400, 3 + dice(i, 7) * 2, 2.2 + dice(i, 8) * 1.4, .30 + dice(i, 9) * .12);
  if (kind === 'spark') for (let i = 0; i < many(26); i++) glow(i + 500, .9 + dice(i, 7) * 1.1, [1, .93, .66], .5 + dice(i, 9) * .5);
  return new Float32Array(out);
}
