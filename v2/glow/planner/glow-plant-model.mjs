import { plantArt } from './glow-plants-art.mjs';
import { PALETTE, hasForm } from './glow-plants-flora.mjs';
import { VARIEGATED } from './glow-plants-epic.mjs';

// Объёмная модель из рисунка персонажа: горшок становится телом вращения, каждый лист отдельной
// изогнутой пластиной со своей глубиной, кактусы и камни выпуклыми телами, лицо ложится на горшок.
// Вершина: место 3, нормаль 3, цвет 3, точка вращения 3, движение 3 (сторона, фаза, вид).
export const STRIDE = 19;
const LEAF = 1, STIFF = 2, EYE = 3;
export const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
export const put = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const numbers = text => (text.match(/-?(?:\d+\.\d+|\.\d+|\d+)/g) || []).map(Number);
export function matrix(text) {
  let m = [1, 0, 0, 1, 0, 0];
  for (const [, name, args] of (text || '').matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [a, b = name === 'scale' ? a : 0, c = 0] = numbers(args);
    if (name === 'translate') m = mul(m, [1, 0, 0, 1, a, b]);
    else if (name === 'scale') m = mul(m, [a, 0, 0, b, 0, 0]);
    else { const r = a * Math.PI / 180, k = Math.cos(r), s = Math.sin(r); m = mul(mul(mul(m, [1, 0, 0, 1, b, c]), [k, s, -s, k, 0, 0]), [1, 0, 0, 1, -b, -c]); }
  }
  return m;
}
/** Ломаные линии пути. Прямые тоже делятся, чтобы лист мог изогнуться. */
export function outlines(d, steps = 7) {
  const lines = []; let line, x = 0, y = 0;
  const to = (nx, ny) => { x = nx; y = ny; line.push([x, y]); };
  const straight = (nx, ny) => { const fx = x, fy = y, n = Math.max(1, Math.min(9, Math.round(Math.hypot(nx - fx, ny - fy) / 11))); for (let i = 1; i <= n; i++) to(fx + (nx - fx) * i / n, fy + (ny - fy) * i / n); };
  for (const [, op, args] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const v = numbers(args), up = op.toUpperCase(), rel = op !== up;
    if (up === 'M') { line = [[x, y] = [v[0], v[1]]]; lines.push(line); for (let i = 2; i < v.length; i += 2) straight(v[i], v[i + 1]); }
    else if (up === 'L') for (let i = 0; i < v.length; i += 2) straight(v[i] + (rel ? x : 0), v[i + 1] + (rel ? y : 0));
    else if (up === 'H') straight(v[0] + (rel ? x : 0), y);
    else if (up === 'V') straight(x, v[0] + (rel ? y : 0));
    else if (up === 'Z') { if (Math.hypot(line[0][0] - x, line[0][1] - y) > .1) straight(...line[0]); }
    else {
      const size = up === 'C' ? 6 : 4;
      for (let i = 0; i + size <= v.length; i += size) {
        const p = v.slice(i, i + size).map((n, k) => n + (rel ? (k % 2 ? y : x) : 0)), ox = x, oy = y;
        for (let k = 1; k <= steps; k++) {
          const t = k / steps, q = 1 - t;
          if (size === 6) to(q * q * q * ox + 3 * q * q * t * p[0] + 3 * q * t * t * p[2] + t * t * t * p[4], q * q * q * oy + 3 * q * q * t * p[1] + 3 * q * t * t * p[3] + t * t * t * p[5]);
          else to(q * q * ox + 2 * q * t * p[0] + t * t * p[2], q * q * oy + 2 * q * t * p[1] + t * t * p[3]);
        }
      }
    }
  }
  return lines;
}
export const area = p => p.reduce((sum, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return sum + x * b - a * y; }, 0) / 2;
export function triangulate(points) {
  const ring = points.map((_, i) => i), out = [], sign = Math.sign(area(points)) || 1;
  const cross = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * sign;
  for (let guard = 0; ring.length > 3 && guard < 4000; guard++) {
    let cut = -1;
    for (let i = 0; i < ring.length && cut < 0; i++) {
      const ia = ring[(i || ring.length) - 1], ib = ring[i], ic = ring[(i + 1) % ring.length], a = points[ia], b = points[ib], c = points[ic];
      if (cross(a, b, c) <= 1e-6) continue;
      if (!ring.some(k => k !== ia && k !== ib && k !== ic && cross(a, b, points[k]) >= 0 && cross(b, c, points[k]) >= 0 && cross(c, a, points[k]) >= 0)) cut = i;
    }
    if (cut < 0) cut = ring.findIndex((k, i) => Math.abs(cross(points[ring[(i || ring.length) - 1]], points[k], points[ring[(i + 1) % ring.length]])) <= 1e-6);
    if (cut < 0) cut = 0;
    out.push(ring[(cut || ring.length) - 1], ring[cut], ring[(cut + 1) % ring.length]);
    ring.splice(cut, 1);
  }
  if (ring.length === 3) out.push(...ring);
  return out;
}
/** Меняет диагонали соседних треугольников, пока сетка не станет ровной: длинные иглы дают штрихи в бликах. */
function relax(points, faces) {
  const T = []; for (let i = 0; i < faces.length; i += 3) T.push([faces[i], faces[i + 1], faces[i + 2]]);
  const cross = (a, b, c) => (points[b][0] - points[a][0]) * (points[c][1] - points[a][1]) - (points[b][1] - points[a][1]) * (points[c][0] - points[a][0]);
  const angle = (o, a, b) => { const ax = points[a][0] - points[o][0], ay = points[a][1] - points[o][1], bx = points[b][0] - points[o][0], by = points[b][1] - points[o][1]; return Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by); };
  for (let pass = 0; pass < 14; pass++) {
    const edges = new Map(), touched = new Set(); let flips = 0;
    T.forEach((t, i) => { for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], key = Math.min(a, b) + ':' + Math.max(a, b); (edges.get(key) || edges.set(key, []).get(key)).push([i, a, b, t[(k + 2) % 3]]); } });
    for (const pair of edges.values()) {
      if (pair.length !== 2) continue;
      const [[i, a, b, c], [j, , , d]] = pair;
      if (touched.has(i) || touched.has(j) || c === d || angle(c, a, b) + angle(d, a, b) <= Math.PI + 1e-4) continue;
      if (cross(c, d, a) * cross(c, d, b) >= -1e-6) continue;
      T[i] = [a, d, c]; T[j] = [d, b, c]; touched.add(i); touched.add(j); flips++;
    }
    if (!flips) break;
  }
  return T.flat();
}
// Матовый гель: у тонкого края молочный, в толще густой.
export const hex = text => { let h = text.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
const GEL = Object.fromEntries(Object.entries(PALETTE).map(([name, tones]) => [name, tones.map(hex)]));
const MILKY = new Set(['tineke', 'ruby', 'garnet', 'black', 'dragon', 'scaled', 'lunar', 'raven', 'obsidian', 'moon', 'santa', 'desert', 'rubber', 'lily', 'zz', 'velvet', 'prickly']), PIGMENT = .12, inked = part => ({ ...part, move: [part.move[0], part.move[1], Math.round(part.move[2]) + PIGMENT] });
export const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** Радиус горшка на высоте y рисунка. */
const POT = [[148, 40.6], [160, 40.2], [175, 39], [188, 37.6], [198, 35.6], [205, 32], [212, 22]];
const potRadius = y => { for (let i = 1; i < POT.length; i++) if (y <= POT[i][0]) { const [a, b] = [POT[i - 1], POT[i]]; return a[1] + (b[1] - a[1]) * Math.max(0, (y - a[0]) / (b[0] - a[0])); } return 24; };

export const SOFT = 'soft', GLASS = 'glass';
export const FACES = [['smile', 'Улыбка'], ['beads', 'Бусинки'], ['big', 'Глазастик'], ['sleepy', 'Соня'], ['moustache', 'Усач'], ['cat', 'Котик'], ['glasses', 'Очкарик'], ['wink', 'Озорник'], ['lashes', 'Реснички'], ['love', 'Сердечки'], ['star', 'Звёздочка'], ['grumpy', 'Ворчун'], ['vampire', 'Вампирчик'], ['teeth', 'Зубастик'], ['none', 'Без лица'],
  ['portrait', 'Портрет', 1], ['human', 'Живой', 1], ['doll', 'Кукла', 1], ['grandpa', 'Дедушка', 1], ['kitty', 'Кошка', 1], ['puppy', 'Щенок', 1], ['owl', 'Сова', 1], ['frog', 'Лягушка', 1], ['cyclops', 'Циклоп', 1]];
// Форма: боковая линия [высота, радиус] от края до дна и поперечный рисунок. Лицо ложится на гладкую сторону.
const square = (a, n) => (Math.abs(Math.cos(a)) ** n + Math.abs(Math.sin(a)) ** n) ** (-1 / n), side6 = Math.PI / 3;
const hexa = a => { const k = ((a + side6 / 2) % side6 + side6) % side6 - side6 / 2; return 1 / Math.max(Math.cos(k), .5 * (Math.cos(k) + .885)); };
export const SHAPES = {
  ball: ['Шар', [[150, 31], [155, 35.5], [162, 39.4], [171, 42], [181, 42.3], [191, 40], [200, 34.8], [207, 27], [211.5, 17], [213.2, 0]]],
  cup: ['Стакан', [[150, 40.6], [160, 40.2], [172, 39.5], [184, 38.4], [195, 36.4], [204, 32], [210, 25], [213, 14], [213.2, 0]]],
  bowl: ['Пиала', [[150, 45.5], [158, 45], [167, 43.6], [176, 41.4], [186, 37.6], [195, 32], [203, 25.6], [209, 23], [213, 22], [213.2, 0]]],
  vase: ['Ваза', [[150, 33.5], [154, 30.6], [158, 31.6], [165, 37.6], [173, 41.4], [182, 41.6], [192, 37.6], [202, 30.5], [210, 24.5], [213, 20], [213.2, 0]]],
  cube: ['Кубик', [[150, 36.4], [160, 36.8], [180, 36.8], [196, 36.2], [205, 33.4], [210.6, 28], [213, 18], [213.2, 0]], a => square(a, 5), 1],
  hexa: ['Гранёный', [[150, 40.2], [160, 39.4], [175, 38], [190, 36.4], [203, 34], [209.6, 30], [213, 20], [213.2, 0]], hexa, 1],
  ribs: ['Рифлёный', [[150, 40], [160, 40.4], [172, 40.2], [184, 39], [195, 36.6], [204, 32], [210, 25], [213, 14], [213.2, 0]], a => 1 - .055 * (.5 - .5 * Math.cos(a * 22)) * Math.min(1, Math.max(.0, Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) - .62) * 6)],
  rings: ['Колечки', [[150, 37], [154, 40.6], [160, 41.8], [166, 41.2], [169.5, 39.6], [173, 41.3], [179, 42], [185, 41], [188.6, 38.8], [192, 39.6], [198, 38.6], [205, 33], [210.5, 24], [213, 12], [213.2, 0]]],
  ears: ['Ушки', [[150, 37.4], [157, 39.2], [167, 40.6], [178, 40.8], [189, 38.8], [199, 34.4], [207, 26.6], [211.6, 17], [213.2, 0]]],
};
export const MATTERS = [['smoke', 'Дымка'], ['clear', 'Хрусталь'], ['foil', 'Фольга'], ['matte', 'Матовый'], ['glaze', 'Глазурь'], ['stone', 'Терраццо']];
/** Растущий список чисел: миллионы вершин обычным массивом телефон собирает секунды. */
class Numbers {
  constructor() { this.data = new Float64Array(1 << 16); this.length = 0; }
  vertex(at, nx, ny, nz, tint, pivot, move, rim) {
    if (this.length + STRIDE > this.data.length) { const more = new Float64Array(this.data.length * 2); more.set(this.data); this.data = more; }
    const d = this.data; let i = this.length;
    d[i++] = at[0]; d[i++] = at[1]; d[i++] = at[2]; d[i++] = nx; d[i++] = ny; d[i++] = nz; d[i++] = tint[0]; d[i++] = tint[1]; d[i++] = tint[2];
    d[i++] = pivot[0]; d[i++] = pivot[1]; d[i++] = pivot[2]; d[i++] = move[0]; d[i++] = move[1]; d[i++] = move[2]; d[i++] = rim[0]; d[i++] = rim[1]; d[i++] = rim[2]; d[i++] = rim[3];
    this.length = i;
  }
  floats() { return new Float32Array(this.data.subarray(0, this.length)); }
}
const NO_RIM = [0, 0, 0, 99], FORMS = new Map();
/** Сетка листа по контуру. У одного растения десятки одинаковых листьев, форма считается один раз. */
function leafForm(outline, detail) {
  const key = detail + '|' + outline.join(';'), known = FORMS.get(key);
  if (known) return known;
  let faces = [];
  const points = [...outline], half = new Map(), queue = relax(points, triangulate(points)), far = (a, b) => Math.hypot(points[a][0] - points[b][0], points[a][1] - points[b][1]);
  let head = 0;
  while (head < queue.length) {
    const a = queue[head++], b = queue[head++], c = queue[head++], sizes = [far(a, b), far(b, c), far(c, a)], long = Math.max(...sizes);
    if (long <= detail || points.length > 6000) { faces.push(a, b, c); continue; }
    const [p, q, r] = [[a, b, c], [b, c, a], [c, a, b]][sizes.indexOf(long)], key = Math.min(p, q) + ':' + Math.max(p, q);
    if (!half.has(key)) half.set(key, points.push([(points[p][0] + points[q][0]) / 2, (points[p][1] + points[q][1]) / 2]) - 1);
    const m = half.get(key);
    queue.push(p, m, r, m, q, r);
  }
  faces = relax(points, faces);
  const turn = Math.sign(area(outline)) || 1;
  const edges = points.map((p, i) => {
    let far = 1e9, gx = 0, gy = 0;
    for (let k = 0; k < outline.length; k++) {
      const a = outline[k], b = outline[(k + 1) % outline.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l / l));
      const ox = a[0] + dx * t - p[0], oy = a[1] + dy * t - p[1], d = Math.hypot(ox, oy);
      if (d < far - 1e-6) { far = d; [gx, gy] = d > .4 ? [ox / d, oy / d] : [dy / l * turn, -dx / l * turn]; }
    }
    return [i < outline.length ? 0 : far, gx, gy];
  });
  let deep = edges.map(([e]) => Math.min(1, e / 15));
  for (let pass = 0; pass < 5; pass++) {
    const sum = deep.map(v => v * 2), n = deep.map(() => 2);
    for (let i = 0; i < faces.length; i += 3) for (let k = 0; k < 3; k++) { const a = faces[i + k], b = faces[i + (k + 1) % 3]; sum[a] += deep[b]; sum[b] += deep[a]; n[a]++; n[b]++; }
    deep = sum.map((v, i) => v / n[i]);
  }
  const made = { points, faces, edges, deep };
  if (FORMS.size > 80) FORMS.delete(FORMS.keys().next().value);
  FORMS.set(key, made);
  return made;
}
/** Растение с горшком и мордочка собираются отдельно: смена лица не трогает тяжёлую зелень. */
export function plantModel(plant, mood, style = GLASS, section = 'body') {
  const soft = style === SOFT;
  const own_form = hasForm(plant.species || '', plant.stage || 0);
  const holder = document.createElement('template');
  holder.innerHTML = plantArt(plant, mood);
  const root = holder.content.querySelector('svg'), body = root.querySelector('.pl-body'), out = new Numbers();
  const still = { pivot: [0, 0, 0], move: [0, 0, 0] };
  function color(element, name, points) {
    const value = element.getAttribute(name);
    if (!value?.startsWith('url')) { const c = value?.startsWith('#') ? hex(value) : [.1, .07, .19]; return () => c; }
    const gradient = root.querySelector(value.slice(4, -1)), [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map(k => Number(gradient.getAttribute(k)));
    const stops = [...gradient.children].map(stop => [Number(stop.getAttribute('offset') || 0), hex(stop.getAttribute('stop-color'))]);
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]), left = Math.min(...xs), top = Math.min(...ys), w = Math.max(...xs) - left || 1, h = Math.max(...ys) - top || 1, len = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    return ([x, y]) => {
      const t = Math.max(0, Math.min(1, (((x - left) / w - x1) * (x2 - x1) + ((y - top) / h - y1) * (y2 - y1)) / len));
      const next = Math.max(1, stops.findIndex(([at]) => at >= t)), a = stops[next - 1], b = stops[next];
      return blend(a[1], b[1], Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1))));
    };
  }
  function mesh(vertices, colors, faces, part, rims) {
    const normals = vertices.map(() => [0, 0, 0]);
    for (let i = 0; i < faces.length; i += 3) {
      const a = vertices[faces[i]], b = vertices[faces[i + 1]], c = vertices[faces[i + 2]];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if (!part.solid && n[2] < 0) n = n.map(v => -v);
      for (let j = 0; j < 3; j++) { const sum = normals[faces[i + j]]; sum[0] += n[0]; sum[1] += n[1]; sum[2] += n[2]; }
    }
    for (const k of faces) { const n = normals[k], len = Math.hypot(...n) || 1; out.vertex(vertices[k], n[0] / len, n[1] / len, n[2] / len, colors[k], part.pivot, part.move, rims ? rims[k] : NO_RIM); }
  }
  /** Надутая форма по контуру: спереди и сзади подушка, у края крутая. Закругление досчитывает шейдер. */
  function sheet(outline, tint, place, part, detail = 15, thick = .62, wide = 5.5, gel_ = {}) {
    if (outline.length < 3) return;
    outline = outline.filter((p, i) => { const q = outline[(i || outline.length) - 1]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .05; });
    const { points, faces, edges, deep } = leafForm(outline, detail);
    const R = Math.min(wide, Math.max(...edges.map(e => e[0])) || 1), flat = points.map(p => place(p)), base = flat.map(() => [0, 0, 0]);
    for (let i = 0; i < faces.length; i += 3) {
      const a = flat[faces[i]], b = flat[faces[i + 1]], c = flat[faces[i + 2]], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if (n[2] < 0) n = n.map(v => -v);
      for (let j = 0; j < 3; j++) { const sum = base[faces[i + j]]; sum[0] += n[0]; sum[1] += n[1]; sum[2] += n[2]; }
    }
    const broad = Math.max(...points.map(p => Math.abs(p[0]))) || 1, tall = Math.max(...points.map(p => -p[1])) || 1, tones_ = GEL[gel_.tone] || GEL.leaf, tones = plant.stage === 10 && !own_form ? [blend(tones_[0], [1, .52, .95], .8), tones_[1], tones_[2]] : tones_, most = Math.max(...deep) || 1, narrow = gel_.small && Math.max(...outline.map(p => Math.abs(p[0]))) < 14;
    let thick_ = points.map((p, i) => { const up_ = Math.max(0, Math.min(1, -p[1] / tall)), rib_ = i < outline.length && Math.abs(p[0]) > .5; if (gel_.bent && gel_.small && most > .3) { const c_ = Math.min(1, deep[i] / most); return Math.max(0, Math.min(1, (c_ * 1.30 + .04 - .46 * up_ ** 1.5) * (.42 + .58 * Math.min(1, deep[i] * 3.2)))); } if (gel_.bent) return most < .42 ? .74 - .34 * up_ : Math.min(1, .16 + deep[i] / most * (.95 - .5 * up_)); if (gel_.small && narrow) return .80 - .34 * up_; if (gel_.small) return (.84 - .46 * up_) * (rib_ ? .62 : 1); const along = Math.max(0, Math.min(1, -p[1] / tall)), mid = 1 - Math.min(1, Math.abs(p[0]) / broad), t = Math.max(0, Math.min(1, (mid * 1.32 + .02 - .60 * along ** 1.5) * (.42 + .58 * Math.min(1, deep[i] * 3.2)))); return t; });
    const smooth = (list, times) => { for (let pass = 0; pass < times; pass++) { const sum = list.map(v => v * 2), n = list.map(() => 2); for (let i = 0; i < faces.length; i += 3) for (let k = 0; k < 3; k++) { const a = faces[i + k], b = faces[i + (k + 1) % 3]; sum[a] += list[b]; sum[b] += list[a]; n[a]++; n[b]++; } list = sum.map((v, i) => v / n[i]); } return list; };
    thick_ = smooth(thick_, gel_.small ? 1 : gel_.bent ? 3 : 8);
    // Молочный край шириной с ладонь прорези монстеры: у цельного листа его даёт расстояние до контура.
    if (MILKY.has(gel_.tone)) { const span = Math.min(11, Math.max(...edges.map(e => e[0])) * .6); thick_ = thick_.map((t, i) => { const k = Math.min(1, edges[i][0] / span); return Math.min(1, t * 1.22) * (.12 + .88 * k); }); thick_ = smooth(thick_, 1); }
    const gel = thick_.map(t => t < .38 ? blend(tones[0], tones[1], t / .38) : blend(tones[1], tones[2], (t - .38) / .62));
    const spots = VARIEGATED[gel_.tone], seed_ = Math.round(part.pivot[0] * 1.7 + part.pivot[1] * 2.3); if (spots) points.forEach((p, i) => { gel[i] = spots(gel[i], p[0], p[1], thick_[i], edges[i][0], seed_); });
    for (const face of [-1, 1]) {
      const up = edges.map(([e]) => { const k = 1 - Math.min(1, e / R); return face * R * thick * Math.sqrt(Math.max(0, 1 - k * k)); }), at = points.map((p, i) => place(p, up[i]));
      const rims = points.map((p, i) => { const q = place([p[0] + edges[i][1], p[1] + edges[i][2]]), v = q.map((n, k) => n - flat[i][k]), l = Math.hypot(...v) || 1; return [...v.map(n => n / l), Math.min(1, edges[i][0] / R + (narrow ? .5 : 0))]; });
      for (const k of faces) { const n = base[k], l = (Math.hypot(...n) || 1) * face; out.vertex(at[k], n[0] / l, n[1] / l, n[2] / l, gel[k], part.pivot, part.move, rims[k]); }
    }
    return p => R * thick * .97;
  }
  function ribbon(points, width, tint, place, part) {
    const edge = [], faces = [];
    points.forEach(([x, y], i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / len * width / 2, ny = (b[0] - a[0]) / len * width / 2;
      edge.push([x + nx, y + ny], [x - nx, y - ny]);
      if (i) { const k = i * 2; faces.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    });
    mesh(edge.map(place), edge.map(tint), faces, part);
  }
  function tube(points, radius, tint, part) {
    const vertices = [], colors = [], faces = [], sides = part.sides || 10;
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], d = b.map((v, k) => v - a[k]), len = Math.hypot(...d) || 1;
      const u = [-d[1] / len, d[0] / len, 0], w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]].map(v => v / len);
      for (let s = 0; s < sides; s++) {
        const t = s / sides * Math.PI * 2, r = radius * (part.fat ? part.fat(i / (points.length - 1)) : part.even ? 1 : 1.15 - .4 * i / points.length);
        vertices.push(p.map((v, k) => v + (u[k] * Math.cos(t) + w[k] * Math.sin(t)) * r)); colors.push(tint);
        if (i) { const q = (i - 1) * sides, n = (s + 1) % sides; faces.push(q + s, q + n, q + sides + s, q + n, q + sides + n, q + sides + s); }
      }
    });
    mesh(vertices, colors, faces, part);
  }
  /** Выпуклое тело по контуру: спереди и сзади одинаковые подушки. */
  function dome(points, thick, tint, place, part) {
    const cx = points.reduce((s, p) => s + p[0], 0) / points.length, cy = points.reduce((s, p) => s + p[1], 0) / points.length, rings = [0, .3, .55, .75, .9, .98, 1];
    for (const face of [1, -1]) {
      const vertices = [], colors = [], faces = [], n = points.length;
      rings.forEach((k, r) => points.forEach(([x, y], i) => {
        const at = [cx + (x - cx) * k, cy + (y - cy) * k];
        vertices.push(place(at, face * thick * Math.sqrt(1 - k * k))); colors.push(tint(at));
        if (r) { const a = (r - 1) * n + i, b = (r - 1) * n + (i + 1) % n; faces.push(a, b, a + n, b, b + n, a + n); }
      }));
      mesh(vertices, colors, faces, { ...part, solid: false });
    }
    return ([x, y]) => { // высота поверхности над точкой, чтобы положить на неё иголки
      const reach = Math.max(...points.map(([px, py]) => { const l = Math.hypot(px - cx, py - cy); return ((px - cx) * (x - cx) + (py - cy) * (y - cy)) / l / l; }));
      return thick * Math.sqrt(Math.max(0, 1 - reach * reach)) + .8;
    };
  }
  const oval = (cx, cy, rx, ry, n = 20) => Array.from({ length: n }, (_, i) => [cx + Math.cos(i / n * Math.PI * 2) * rx, cy + Math.sin(i / n * Math.PI * 2) * ry]);
  function shape(element) {
    const get = name => Number(element.getAttribute(name) || 0), tag = element.tagName.toLowerCase();
    if (tag === 'path') return outlines(element.getAttribute('d'));
    if (tag === 'ellipse') return [oval(get('cx'), get('cy'), get('rx'), get('ry'))];
    if (tag === 'circle') return [oval(get('cx'), get('cy'), get('r'), get('r'), 14)];
    if (tag === 'rect') {
      const r = get('rx'), x = get('x'), y = get('y'), w = get('width'), h = get('height');
      return [Array.from({ length: 36 }, (_, i) => { const t = (i + .5) / 36 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [x + (c > 0 ? w - r : r) + c * r, y + (s > 0 ? h - r : r) + s * r]; })];
    }
    return [];
  }

  // Каждому листу своя глубина и наклон: соседние листья уходят в разные стороны от плоскости рисунка.
  const leaves = [...body.querySelectorAll('.pl-leaf')], count = leaves.length;
  const above = element => { let m = [1, 0, 0, 1, 0, 0]; for (let e = element; e && e !== body; e = e.parentElement) m = mul(matrix(e.getAttribute('transform')), m); return m; };
  const poses = new Map(leaves.map((leaf, i) => {
    const m = above(leaf), origin = numbers(leaf.style.transformOrigin || ''), fixed = origin.length > 1, [x, y] = put(m, fixed ? origin[0] : 0, fixed ? origin[1] : 0);
    const side = Number(leaf.style.getPropertyValue('--side')) || 1, stiff = leaf.classList.contains('stiff');
    const own_lean = leaf.style.getPropertyValue('--lean'), lean = own_lean ? +own_lean : fixed ? 0 : (stiff ? .3 : .5) * ((i + .5) / count * 2 - 1) + (stiff ? .12 : .2) * (i % 2 ? 1 : -1);
    const deep_ = leaf.style.getPropertyValue('--z');
    return [leaf, { m, x, y, z: deep_ ? +deep_ : lean * Math.min(46, 10 + Math.hypot(x - 100, y - 148) * .75), lean, roll: fixed || stiff || own_lean ? 0 : Math.sign(side) * .24, stiff, fixed,
      part: { pivot: [x, y, 0], move: [side, Number(leaf.style.getPropertyValue('--n')) || 0, stiff ? STIFF : LEAF] } }];
  }));
  for (const pose of poses.values()) pose.part.pivot[2] = pose.z;
  const nearest = (x, y) => [...poses.values()].reduce((best, pose) => { const far = Math.hypot(pose.x - x, pose.y - y); return !best || far < best.far ? { far, pose } : best; }, null);

  let layer = 0, surface = null;
  function draw(element, m, pose, depth) {
    const own = mul(m, matrix(element.getAttribute('transform')));
    if (element.tagName.toLowerCase() === 'g') {
      const flower = element.children.length > 4 && element.lastElementChild.tagName.toLowerCase() === 'circle';
      for (const child of element.children) draw(child, own, pose, depth + (flower && child === element.lastElementChild ? 4 : 0));
      return null;
    }
    let lines = shape(element); const before = element.previousElementSibling, after = element.nextElementSibling, d = element.getAttribute('d'), flip = 'scale(-1 1)';
    if (d && before?.getAttribute('d') === d && element.getAttribute('transform') === flip) return null;
    if (d && after?.getAttribute('d') === d && after.getAttribute('transform') === flip) { lines = lines.map(line => { const tip = Math.min(...line.map(q => q[1])); return line.filter((q, i) => !i || Math.abs(q[0]) > .01 || q[1] === tip && line.findIndex(o => o[1] === tip) === i); }).map(line => [...line, ...line.slice(1, -1).reverse().map(([x, y]) => [-x, y])]); element = after; }
    else if (pose && !pose.stiff && !pose.fixed && element.getAttribute('fill')?.startsWith('url') && before?.getAttribute('fill')?.startsWith('url')) return null;
    const stroke = element.getAttribute('stroke'), width = Number(element.getAttribute('stroke-width') || 0) || 3, fill = element.getAttribute('fill');
    const part = pose?.part || still, lift = depth + (layer += .012);
    const crease = element.dataset?.fold ? Math.hypot(own[0], own[1]) / (pose?.size || 1) : 0;
    const place = ([lx, ly], up = 0) => { if (crease) up += (-lx * lx * .013 - ly * .16 + lx * .10) * crease; if (pose?.stiff && element.closest('[data-flower]')) up += 11;
      if (!pose || pose.fixed) { const [x, y] = put(own, lx, ly); return [x, y, (pose?.z || 0) + lift + up]; }
      // Точка листа в его собственных осях: складка по жилке, изгиб по длине, затем крен и наклон.
      const [px, py] = put(pose.inner(own), lx, ly), along = Math.max(0, Math.min(1, -py / 110));
      let z = up + lift * .5 + (pose.stiff ? 0 : 15 * Math.sin(along * Math.PI) - 16 * along * along - px * px * .0052 + Math.sin(along * 7 + px * .05) * 1.4 - 9 * along * along), x = px, y = py;
      [x, z] = [x * Math.cos(pose.roll) + z * Math.sin(pose.roll), z * Math.cos(pose.roll) - x * Math.sin(pose.roll)];
      [y, z] = [y * Math.cos(pose.lean) + z * Math.sin(pose.lean), z * Math.cos(pose.lean) - y * Math.sin(pose.lean)];
      const [wx, wy] = put(pose.m, x, y);
      return [wx, wy, pose.z + z * pose.size];
    };
    if (fill && fill !== 'none') for (const points of lines) {
      const tint = color(element, 'fill', points), tag = element.tagName.toLowerCase();
      const bright = inked(part), r_ = Number(element.getAttribute('r')) * Math.hypot(own[0], own[1]);
      if (tag === 'circle') dome(points, element.dataset.ball ? r_ * .92 : r_ * .6, tint, place, bright);
      else if (tag === 'rect' && points.length) pose ? pose.surface = dome(points, Number(element.getAttribute('width')) * .46, tint, place, bright) : dome(points, 3, tint, (p, up) => { const [x, y] = put(own, ...p); return [x, y, nearest(x, y + 26).pose.z + 9 + up]; }, still);
      else if (tag === 'ellipse' && pose?.stiff) pose.surface = dome(points, 19, tint, place, bright);
      else if (pose?.stiff && !element.closest('[data-flower]')) continue; // тень половины нужна только плоскому рисунку
      else if (!pose && element.parentElement !== body && !element.closest('[data-flower]')) surface = dome(points, 20 * Math.min(1, Math.hypot(own[0], own[1]) * 1.1), tint, place, bright);
      else {
        const { d: fine, fat, bent } = element.dataset, own_ = pose && element.parentElement.classList.contains('pl-leaf');
        const own2 = Math.hypot(own[0], own[1]), thin_ = +fine > 19 ? Math.min(1, own2 / (pose && !pose.fixed ? pose.size : 1) * 1.5) : 1;
        const top_ = sheet(points, tint, (p, up = 0) => place(p, up * thin_), part, fine ? +fine : own_ && pose.size > .4 ? 9 : own_ ? 14 : 20, bent && fat ? 1 : fat ? .95 : .62, bent && fat ? 60 : fat ? 5.5 + +fat : 5.5, { tone: element.getAttribute('fill').match(/([a-z]+)[AB]\)/)?.[1], bent, small: bent || +fine > 19 ? fine : 0 });
        if (pose && !pose.stiff) pose.top = top_ && (p => top_(p) * thin_);
      }
    }
    if (stroke) for (const points of lines) {
      const tint = color(element, 'stroke', points)(), dye = element.dataset.ink;
      if (dye && pose?.fixed && Math.hypot(own[0], own[1]) < .9) { const size_ = Math.hypot(own[0], own[1]); ribbon(points, width, () => tint, p => place(p, (pose.top?.(p) ?? 1) + .5 + size_ * .6), inked(part)); continue; }
      if (!pose || pose.fixed && !pose.stiff) {
        const flat = points.map(p => put(own, ...p)), end = flat[flat.length - 1], leaf = nearest(...end), z = !pose && leaf?.far < 2 ? leaf.pose.z : 0;
        tube(flat.map(([x, y], i) => [x, y, z * (i / (flat.length - 1)) ** 1.5]), width / 2 * 1.25, tint, dye ? inked(part) : part);
      } else {
        if (dye) { ribbon(points, width, () => tint, p => place(p, pose.surface ? pose.surface(p) : (pose.top?.(p) ?? 2) + 1.4), inked(part)); continue; }
        const on = pose.surface, dash = element.getAttribute('stroke-dasharray'), pale = blend(tint, [.35, .75, .55], pose.stiff ? .1 : .55);
        const wide_ = +element.dataset.vein || 0;
        if (wide_) { ribbon(points, wide_, () => pale, p => place(p, (pose.top?.(p) ?? 2) + 1.2), { ...part, move: [part.move[0], part.move[1], Math.round(part.move[2]) + .32] }); continue; }
        const parts = dash ? points.flatMap(([x, y]) => [-3, 3].map(d => [[x, y + d - .8], [x, y + d + .8]])) : [points];
        for (const line of parts) ribbon(line, line === parts[0] && !points.some(q => q[0]) ? 2 : 1.1, () => pale, p => place(p, on ? on(p) : (pose.top?.(p) ?? 2) + 2), { ...part, move: [part.move[0], part.move[1], part.move[2] === LEAF ? 1.25 : part.move[2] + .25] });
      }
    }
    return null;
  }
  // Матрица рисунка внутри листа считается от его черешка, поэтому вложенные листочки вайи гнутся вместе с ним.
  for (const pose of poses.values()) {
    const [a, b, c, d, e, f] = pose.m, det = a * d - b * c, back = [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
    pose.size = Math.sqrt(Math.abs(det));
    pose.inner = own => mul(back, own);
  }
  for (const circle of body.querySelectorAll('circle')) if (circle.parentElement !== body && circle.parentElement.children.length > 4) circle.parentElement.dataset.flower = '1';

  const children = [...body.children], pot = children.findIndex(e => e.getAttribute('fill')?.endsWith('pot)'));
  function walk(element, m) {
    const pose = poses.get(element);
    if (pose) { for (const child of element.children) draw(child, pose.m, pose, 0); return; }
    if (element.tagName.toLowerCase() === 'g' && element.querySelector('.pl-leaf')) { const own = mul(m, matrix(element.getAttribute('transform'))); for (const child of element.children) walk(child, own); return; }
    draw(element, m, null, element.dataset?.flower ? 30 : 0);
  }
  if (section === 'body') for (const child of children.slice(1, pot)) walk(child, [1, 0, 0, 1, 0, 0]);

  // Стеклянный горшок, внутри вода (уровень задаёт запас) и корни.
  const tone = color(children[pot], 'fill', [[0, 0], [1, 1]]), sides = 56, body_ = tone([.4, .4]);
  function turned(rows, tint, kind) {
    const vertices = [], colors = [], faces = [];
    rows.forEach(([y, r], row) => { for (let k = 0; k < sides; k++) {
      const a = k / sides * Math.PI * 2;
      vertices.push([100 + Math.sin(a) * r, y, Math.cos(a) * r]); colors.push(tint);
      if (row) { const p = (row - 1) * sides, n = (k + 1) % sides; faces.push(p + k, p + sides + k, p + n, p + n, p + sides + k, p + sides + n); }
    } });
    mesh(vertices, colors, faces, { ...still, solid: true, move: [0, 0, kind] });
  }
  const [, profile, cross = () => 1] = SHAPES[plant.shape] || SHAPES.ball, wall = [];
  profile.slice(0, -1).forEach((point, i) => { const at = k => profile[Math.max(0, Math.min(profile.length - 1, k))], steps = 4;
    for (let k = 0; k < steps; k++) { const t = k / steps, mix_ = n => { const [a, b, c, d] = [at(i - 1)[n], point[n], at(i + 1)[n], at(i + 2)[n]]; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); }; wall.push([Math.min(213.2, mix_(0)), Math.max(0, mix_(1))]); } });
  wall.push([213.2, 0]);
  const mouth = profile[0][1], girth = y => { const k = Math.max(1, wall.findIndex(row => row[0] >= y)), [a, b] = [wall[k - 1], wall[k]]; return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (y - a[0]) / Math.max(.01, b[0] - a[0]))); };
  function pottery(rows, tint, kind, around = plant.shape === 'ribs' ? 176 : 72) {
    const vertices = [], faces = [];
    rows.forEach(([y, r], row) => { for (let k = 0; k < around; k++) {
      const a = k / around * Math.PI * 2, wide = r * (1 + (cross(a) - 1) * Math.min(1, r / 24));
      vertices.push([100 + Math.sin(a) * wide, y, Math.cos(a) * wide]);
      if (row) { const p = (row - 1) * around, n = (k + 1) % around; faces.push(p + k, p + around + k, p + n, p + n, p + around + k, p + around + n); }
    } });
    mesh(vertices, vertices.map(() => tint), faces, { ...still, solid: true, move: [0, 0, kind] });
  }
  if (section === 'face') {
    pottery([[152, mouth - 5.2], [148.6, mouth - 5], [146.7, mouth - 3.9], [146, mouth - 2.4], [146.4, mouth - 1], [147.8, mouth - .15], ...wall], body_, 4);
    pottery([[152, mouth - 3.4], [150.6, mouth * .75], [150, mouth * .4], [150, 0]], [.13, .10, .09], 9, 48);
    if (plant.shape === 'ears') for (const way of [-1, 1]) {
      const around = 28, rows = 12, points = [], faces = [];
      for (let i = 0; i <= rows; i++) for (let k = 0; k < around; k++) { const t = i / rows, a = k / around * Math.PI * 2, thin = (1 - t) ** .62 * .96 + .04 * Math.sqrt(1 - t * t);
        points.push([100 + way * (20 + t * 10) + Math.sin(a) * 12.4 * thin, 156 - t * 31, 17 - t * 3 + Math.cos(a) * 5 * thin]);
        if (i) { const p = (i - 1) * around, n = (k + 1) % around; faces.push(p + k, p + n, p + around + k, p + n, p + around + n, p + around + k); } }
      mesh(points, points.map(() => body_), faces, { ...still, solid: true, move: [0, 0, 4] });
    }
  }

  // Лицо на боку горшка. Глаза выпуклые и блестящие: моргают и следят за рукой.
  let raise = 1.4;
  const drawn = { pivot: [0, 0, 0], move: [0, 0, 8] };
  const on = ([x, y], up) => { const flat_ = girth(y), a = (x - 100) / (flat_ + up), r = flat_ * cross(a) + up; return [100 + Math.sin(a) * r, y, Math.cos(a) * r]; };
  function face(element) {
    if (element.classList.contains('pl-eye')) {
      const x = numbers(element.style.transformOrigin)[0], y = 176, eye = { pivot: [x, y, 0], move: [0, 0, 3] }, tall = mood === 'wonder' ? 10.4 : 9;
      dome(oval(x, y, 7.8, tall + .8, 28), 3.8, () => [.07, .045, .14], (p, up = 0) => on(p, 1.2 + Math.max(0, up)), eye);
      const spark = { ...eye, move: [0, 0, 3.4] };
      for (const [dx, dy, r] of [[2.3, -3.4, 2.7], [-2.2, 3.4, 1.3]]) { const ring = oval(x + dx, y + dy, r, r, 14); mesh([[x + dx, y + dy], ...ring].map(p => on(p, 5.2)), ring.concat([0]).map(() => [1, 1, 1]), ring.flatMap((_, i) => [0, 1 + i, 1 + (i + 1) % 14]), spark); }
      return;
    }
    if (element.tagName.toLowerCase() === 'g') { for (const child of element.children) face(child); return; }
    const own = raise += .2, clear = Number(element.getAttribute('opacity') || 1), fill = element.getAttribute('fill'), line = element.classList.contains('pl-line');
    for (const points of shape(element)) {
      const cx = points.reduce((a, p) => a + p[0], 0) / points.length, cy = points.reduce((a, p) => a + p[1], 0) / points.length;
      if (fill && fill !== 'none' && !line) {
        const paint = clear < 1 ? blend(body_, [1, .36, .5], .75) : color(element, 'fill', points)();
        mesh([[cx, cy], ...points].map(p => on(p, own)), [paint, ...points.map(() => paint)], points.flatMap((_, i) => [0, 1 + i, 1 + (i + 1) % points.length]), drawn);
      }
      if (line || element.getAttribute('stroke')) tube(points.map(p => on(p, own + .3)), 1.35, [.09, .06, .16], drawn);
    }
  }
  // Глаз: белок, радужка с переливом и блик. Каждый слой ходит за взглядом на свою величину.
  const V = Number(new URLSearchParams(location.search).get('v') || 1), dark = (plant.matter || 'smoke') === 'smoke' || plant.matter !== 'clear' && plant.tint && hex(plant.tint).reduce((sum, v, i) => sum + v * [.3, .59, .11][i], 0) < .42, NAVY = dark ? [1, .92, .82] : [.36, .17, .10], disc = (points, up, tint, kind, pivot = [100, 172, 0]) => {
    const cx = points.reduce((a, p) => a + p[0], 0) / points.length, cy = points.reduce((a, p) => a + p[1], 0) / points.length, all = [[cx, cy]], n = points.length;
    for (const k of [.5, 1]) for (const [x, y] of points) all.push([cx + (x - cx) * k, cy + (y - cy) * k]);
    const faces = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push(0, 1 + i, 1 + j, 1 + i, 1 + n + i, 1 + j, 1 + j, 1 + n + i, 1 + n + j); }
    mesh(all.map(p => on(p, up)), all.map(tint), faces, { pivot, move: [0, 0, kind] });
  };
  const arc = (points, width, tone = NAVY) => {
    const line = outlines('M' + points[0].join(' ') + 'Q' + points[1].join(' ') + ' ' + points[2].join(' '), 14)[0], part = { pivot: [0, 0, 0], move: [0, 0, 8], even: true };
    tube(line.map(p => on(p, .55)), width, tone, part);
    for (const end of [line[0], line[line.length - 1]]) dome(oval(...end, width, width, 14), width, () => tone, (p, up = 0) => on(p, .55 + up), part);
  };
  if (section === 'face') {
    const face = plant.face || 'smile', y = 168, gap = 14, sad = mood === 'thirst', shut = mood === 'sleep' || mood === 'bliss', joy = mood === 'joy', INK = dark ? NAVY : [.10, .07, .08];
    if (face === 'none') return out.floats();
    const eye = x => ({ pivot: [x, y, 0], move: [0, 0, 3] }), raised = base => (p, up = 0) => on(p, base + Math.max(0, up));
    const closed = x => arc([[x - 5.4, y - 1.8], [x, y + 6.4], [x + 5.4, y - 1.8]], 1.2), happy = x => arc([[x - 5.4, y + 2], [x, y - 7.2], [x + 5.4, y + 2]], 1.2);
    const dot = (x, k = 1) => dome(oval(x, y, 3.2 * k, 3.6 * k, 28), 1.7, () => NAVY, raised(.4), eye(x));
    const bead = x => { dome(oval(x, y, 4.5, 5.1, 30), 2.4, () => INK, raised(.4), eye(x)); if (!dark) { disc(oval(x + 1.5, y - 1.9, 1.45, 1.5, 16), 3, () => [1, 1, 1], 3, [x, y, 0]); disc(oval(x - 1.5, y + 2, .75, .75, 12), 2.9, () => [.75, .78, .95], 3, [x, y, 0]); } };
    const big = (x, side) => {
      disc(oval(x, y, 7.6, 8, 36), .6, () => [1, 1, 1], 3, [x, y, 0]);
      disc(oval(x - side * .8, y + (sad ? 1.6 : .4), 5.7, 6, 32), 1.2, ([, py]) => blend([.06, .06, .20], [.28, .40, .92], Math.max(0, Math.min(1, (py - y + 2) / 9))), 3.2, [x, y, 0]);
      disc(oval(x + 1.4, y - 2.2, 1.8, 1.8, 16), 1.9, () => [1, 1, 1], 3.2, [x, y, 0]); disc(oval(x - 2.6, y + 3.4, .9, .9, 12), 1.9, () => [.8, .87, 1], 3.2, [x, y, 0]);
      if (sad) arc([[x + side * 6, y - 8.4], [x, y - 11.4], [x - side * 6, y - 12.4]], .9);
    };
    // Живой глаз: выпуклое яблоко, радужку, веки и моргание рисует шейдер. Вид: 0 карий, 1 голубой, 2 сова, 3 кошка, 4 лягушка, 5 щенок.
    const ball = (x, y0, r, kind, side, high = .52) => {
      const vertices = [], tones = [], faces = [], around = 36, rows = 9;
      for (let i = 0; i <= rows; i++) for (let k = 0; k < around; k++) {
        const t = i / rows, a = k / around * Math.PI * 2, u = Math.cos(a) * t, v = Math.sin(a) * t;
        vertices.push(on([x + u * r, y0 + v * r], .25 + high * r * Math.sqrt(1 - t * t))); tones.push([u, v, (kind + .5) * side]);
        if (i) { const p = (i - 1) * around, n = (k + 1) % around; faces.push(p + k, p + n, p + around + k, p + n, p + around + n, p + around + k); }
      }
      mesh(vertices, tones, faces, { pivot: [x, y0, 0], move: [0, 0, 10] });
    };
    const ink = { pivot: [0, 0, 0], move: [0, 0, 8] }, skin = c => ({ pivot: [c[0], c[1], 40], move: [0, 0, 11] }), HAIR = dark ? [.90, .86, .95] : [.27, .17, .12];
    const bump = (x, y0, rx, ry, high, tone, part = ink) => dome(oval(x, y0, rx, ry, 28), high, () => tone, raised(.2), part);
    const line = (path, width, tone, fat, part = ink, up = .5) => tube(outlines(path, width < .9 && fat ? 5 : 9)[0].map(p => on(p, up)), width, tone, { ...part, sides: width < .9 ? 5 : 10, ...(fat ? { fat } : { even: true }) });
    const taper = t => Math.sin((.05 + .9 * t) * Math.PI) ** .6 + .04, random = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5; return v - Math.floor(v); };
    // Бровь из отдельных волосков.
    const brow = (x, side, y0, wide, thick = 1, angry = 0) => { for (let i = 0; i < 16; i++) { const t = i / 15, px = x + side * (t - .42) * wide, py = y0 - Math.sin(t * Math.PI * .8 + .35) * 1.9 + (angry - (sad ? 1.6 : 0)) * (.5 - t) * 2.4; line(`M${px} ${py + 1.2 * thick}Q${px + side * .8} ${py - .4} ${px + side * (2.2 + t)} ${py - (1.5 - t * 1.6) * thick}`, .42 * thick, blend(HAIR, [1, 1, 1], random(i + x) * .14), taper, { pivot: [0, 0, 0], move: [0, 0, 8.3] }); } };
    const nose = (y0, k = 1) => { bump(100, y0 - 1.8 * k, 1.7 * k, 3.6 * k, 1.7 * k, [1, 1, 1], skin([100, y0])); bump(100, y0, 2.7 * k, 2 * k, 2.7 * k, [1, 1, 1], skin([100, y0])); for (const s of [-1, 1]) bump(100 + s * 2.3 * k, y0 + .4 * k, 1.4 * k, 1.2 * k, 1.5 * k, [1, 1, 1], skin([100, y0])); };
    const ROSE = dark ? [.90, .55, .60] : [.76, .43, .39];
    // Губы: верхняя с ложбинкой, нижняя полнее. В радости рот открыт, видны зубы и язык.
    const lips = (y0, w, tone = ROSE) => {
      const curl = sad ? 1.7 : mood === 'bliss' || mood === 'calm' ? -1.5 : -.6, deep = blend(tone, [.25, .06, .08], .72);
      if (joy || mood === 'wonder') {
        const rx = joy ? w * .92 : w * .42, up = joy ? .8 : 2.2, down = joy ? 6 : 3;
        const edge = outlines(`M${100 - rx} ${y0}C${100 - rx * .5} ${y0 - up} ${100 + rx * .5} ${y0 - up} ${100 + rx} ${y0}C${100 + rx * .7} ${y0 + down} ${100 - rx * .7} ${y0 + down} ${100 - rx} ${y0}Z`, 12)[0];
        disc(edge, .5, () => [.30, .07, .09], 8);
        if (joy) { disc(outlines(`M${100 - rx * .78} ${y0 - .1}Q100 ${y0 - .8} ${100 + rx * .78} ${y0 - .1}Q100 ${y0 + 2.6} ${100 - rx * .78} ${y0 - .1}Z`, 10)[0], .8, () => [1, .985, .95], 8); disc(oval(100, y0 + 3.5, rx * .42, 1, 16), .85, () => [.94, .42, .44], 8); }
        tube([...edge, edge[0]].map(p => on(p, .6)), .95, tone, { ...ink, even: true });
        return;
      }
      line(`M${100 - w} ${y0 + curl}C${100 - w * .5} ${y0 + .4} ${100 - w * .35} ${y0 + 1.1} 100 ${y0 + 1.1}C${100 + w * .35} ${y0 + 1.1} ${100 + w * .5} ${y0 + .4} ${100 + w} ${y0 + curl}`, 1.35, blend(tone, [1, .86, .84], .14), taper);
      line(`M${100 - w} ${y0 + curl}C${100 - w * .55} ${y0 - 1.5} ${100 - w * .25} ${y0 - 1.5} 100 ${y0 - .7}C${100 + w * .25} ${y0 - 1.5} ${100 + w * .55} ${y0 - 1.5} ${100 + w} ${y0 + curl}`, .98, tone, taper);
      line(`M${100 - w * 1.05} ${y0 + curl}Q${100 - w * .4} ${y0 + .4} 100 ${y0 + .2}Q${100 + w * .4} ${y0 + .4} ${100 + w * 1.05} ${y0 + curl}`, .34, deep, taper, ink, 1.45);
    };
    const muzzle = (y0, w, tone) => { // кошачий рот: чёрточка и две дуги
      line(`M100 ${y0 - 2.6}L100 ${y0}`, .4, tone); const bend = sad ? -2.6 : 3;
      for (const s of [-1, 1]) line(`M100 ${y0}Q${100 + s * w * .5} ${y0 + bend} ${100 + s * w} ${y0 + (sad ? 1.5 : -.4)}`, .5, tone, t => 1 - t * .5);
      if (joy) { disc(outlines(`M${100 - w * .55} ${y0 + 1.6}Q100 ${y0 + .4} ${100 + w * .55} ${y0 + 1.6}Q${100 + w * .3} ${y0 + 6.4} 100 ${y0 + 6.4}Q${100 - w * .3} ${y0 + 6.4} ${100 - w * .55} ${y0 + 1.6}Z`, 8)[0], .7, () => [.34, .08, .10], 8); bump(100, y0 + 4.9, w * .3, 1.5, .7, [.96, .46, .48]); }
    };
    const eyes = (kind, r, wide = 13.4, y0 = y - .5) => { for (const side of [-1, 1]) ball(100 + side * wide, y0, r, kind, side); };
    const flat = (points, high, tone, at, kind = 3) => dome(points, high, () => tone, raised(.4), { pivot: [at[0], at[1], 0], move: [0, 0, kind] });
    const spot = (x, px, py, r) => disc(oval(x + px, y + py, r, r, 12), 3.6, () => [1, 1, 1], 3, [x, y, 0]);
    const lid = (x, side) => { if (shut) closed(x); else happy(x); };
    const LINE = dark ? [.95, .90, .97] : [.20, .12, .12];
    const REAL = {
      human() { eyes(0, 8.6); for (const s of [-1, 1]) brow(100 + s * 13.4, s, y - 10.4, 13); nose(y + 6.6); lips(y + 13.4, 7.8); },
      doll() {
        eyes(1, 9); for (const s of [-1, 1]) { const x = 100 + s * 13.4; brow(x, s, y - 11.4, 11, .62);
          if (!shut) for (let i = 0; i < 7; i++) { const t = i / 6, u = -.55 + t * 1.4, px = x + s * u * 7.4, py = y - .5 - (joy ? 4.4 : 5.6) * Math.sqrt(Math.max(.05, 1 - u * u * .8)); line(`M${px} ${py}Q${px + s * (u + .2) * 1.2} ${py - 1.7} ${px + s * (u + .35) * 2.7} ${py - 2.9 - t * .5}`, .34, [.10, .06, .09], n => 1 - n * .8, { pivot: [x, y + 2, 0], move: [0, 0, 3] }, 3.2 - Math.abs(u) * 2); } }
        nose(y + 6.2, .72); lips(y + 12.2, 4.9, dark ? [1, .42, .58] : [.88, .30, .40]);
        for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1; disc(oval(100 + s * (6 + random(i) * 13), y + 6 + random(i + 40) * 4.6, .42, .4, 8), .25, () => dark ? [.95, .66, .60] : [.76, .46, .36], 8); }
      },
      grandpa() {
        eyes(0, 7.6, 13, y - 1); for (const s of [-1, 1]) brow(100 + s * 13, s, y - 9.4, 15.5, 1.7, .5); nose(y + 5.4, 1.15); if (joy) lips(y + 14.6, 4.6); else lips(y + 14.6, 3.6);
        const GREY = dark ? [.97, .95, .98] : [.80, .77, .76];
        for (const s of [-1, 1]) for (let i = 0; i < 34; i++) { const t = i / 33, x = 100 + s * (.4 + t * 8.4), y0 = y + 8.6 + Math.abs(t - .3) * 1.7 + random(i) * .7, fall = sad ? 7.6 : 5.4 - t * 1.6; line(`M${x} ${y0}Q${x + s * (1 + t * 2.4)} ${y0 + 1.6} ${x + s * (2.2 + t * 5.4)} ${y0 + fall - (sad ? 0 : t * 2.2) + random(i + 9) * 1.1}`, .62, blend(GREY, [.42, .38, .40], random(i * 3 + 5) * .45), n => 1.05 - n * .85, ink, 1 + random(i + 70) * 1.3); }
      },
      kitty() {
        eyes(3, 9.2, 13.6); dome(outlines(`M97 ${y + 5}Q100 ${y + 3.8} 103 ${y + 5}Q102.400 ${y + 8} 100 ${y + 8.4}Q97.600 ${y + 8} 97 ${y + 5}Z`, 8)[0], 1.6, () => [.93, .55, .56], raised(.5), ink); muzzle(y + 11, 5.4, LINE);
        for (const s of [-1, 1]) for (const [from, to, far] of [[7.6, 3.4, 20], [9, 7.8, 21], [10.4, 12.6, 19]]) line(`M${100 + s * 8} ${y + from}Q${100 + s * 17} ${y + (from + to) / 2 - 2} ${100 + s * (8 + far)} ${y + to}`, .3, [.98, .97, 1], n => 1.1 - n * .95, ink, 1.6);
      },
      owl() {
        eyes(2, 10.6, 12.6, y - .6); for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), x = 100 + s * 12.6; if (s * c < -.72) continue; line(`M${x + c * 10} ${y - .6 + n * 10}L${x + c * (13 + random(i) * 1.6)} ${y - .6 + n * (13 + random(i + 3) * 1.6)}`, .8, blend(dark ? [.86, .80, .92] : [.62, .47, .36], [1, .96, .9], random(i + 8) * .6), k => 1 - k * .75, ink, .5); }
        dome(outlines(`M97 ${y + 4}Q100 ${y + 1.6} 103 ${y + 4}Q103 ${y + 8.6} 100 ${y + (joy ? 10.6 : 12.6)}Q97 ${y + 8.6} 97 ${y + 4}Z`, 9)[0], 4.2, ([, py]) => blend([.98, .74, .30], [.60, .36, .12], Math.max(0, Math.min(1, (py - y - 4) / 8))), raised(.4), ink); if (joy) bump(100, y + 13, 2.1, 1.7, .9, [.85, .30, .30]);
      },
      frog() {
        eyes(4, 9.4, 15, y - 2.6); for (const s of [-1, 1]) disc(oval(100 + s * 2.2, y + 4.8, .7, .5, 10), .4, () => LINE, 8);
        if (joy) lips(y + 8, 14, dark ? [.62, .88, .60] : [.42, .60, .36]); else { line(`M83 ${y + (sad ? 13 : 8.2)}Q100 ${y + (sad ? 6.5 : 14.4)} 117 ${y + (sad ? 13 : 8.2)}`, .75, LINE, taper); if (!sad) for (const s of [-1, 1]) line(`M${100 + s * 16.2} ${y + 7}Q${100 + s * 18} ${y + 7.6} ${100 + s * 17.6} ${y + 9.4}`, .5, LINE); }
      },
      puppy() {
        eyes(5, 8.2, 13.8); for (const s of [-1, 1]) brow(100 + s * 12.6, s, y - 10, 6.5, .9);
        dome(outlines(`M94.800 ${y + 5.4}Q100 ${y + 2.4} 105.200 ${y + 5.4}Q104.600 ${y + 9.4} 100 ${y + 10.4}Q95.400 ${y + 9.4} 94.800 ${y + 5.4}Z`, 9)[0], 3.6, () => [.13, .10, .12], raised(.5), ink); disc(oval(98.4, y + 5.2, 1.5, .7, 14), 4.4, () => [.82, .84, .95], 8); muzzle(y + 13, 6.2, LINE);
        if (!sad && !joy) dome(outlines(`M97.600 ${y + 14.6}L102.400 ${y + 14.6}Q103 ${y + 19} 100 ${y + 19.4}Q97 ${y + 19} 97.600 ${y + 14.6}Z`, 8)[0], .9, () => [.96, .50, .54], raised(.5), ink);
      },
      portrait() { // только черты: взгляд из-под века, стрелки, прямые брови, ровный нос, полные губы
        const BROW = dark ? [.86, .74, .60] : [.50, .37, .26], e = y - 1.6;
        for (const s of [-1, 1]) {
          const x = 100 + s * 13.2; ball(x, e, 9, 7, s, .40);
          if (!shut) line(`M${x + s * 5.4} ${e - .6}Q${x + s * 8.2} ${e - 1} ${x + s * 11.4} ${e - 3.7}`, .66, [.09, .05, .08], n => 1.1 - n * .95, { pivot: [x, e, 0], move: [0, 0, 3] }, 1.5);
          for (let i = 0; i < 26; i++) { const t = i / 25, px = x + s * (t - .46) * 17, py = e - 9.4 - Math.sin(Math.min(1, t * 1.15) * Math.PI * .72) * 1.5 + t * t * 1.3 + (sad ? -2 : 0) * (.5 - t), thick = 1 - t * .55; line(`M${px} ${py + 1.1 * thick}Q${px + s * 1.1} ${py - .1} ${px + s * 2.7} ${py - .8 * thick + t * .9}`, .60, blend(BROW, dark ? [1, .95, .86] : [.34, .24, .17], random(i + x) * .4), taper, { pivot: [0, 0, 0], move: [0, 0, 8.3] }); }
        }
        const N = [100, y + 6]; if (!dark) line(`M101.900 ${y - 2.4}Q102.400 ${y + 2} 103.400 ${y + 5}`, .5, [.84, .71, .67], taper, ink, .5);
        bump(100, y + 1.6, 1.5, 6.6, 1.5, [1, 1, 1], skin(N)); bump(100, y + 6.4, 2.9, 2.2, 2.9, [1, 1, 1], skin(N));
        for (const s of [-1, 1]) { bump(100 + s * 2.7, y + 6.9, 1.4, 1.3, 1.5, [1, 1, 1], skin(N)); line(`M${100 + s * .9} ${y + 8.5}Q${100 + s * 2.2} ${y + 9} ${100 + s * 3} ${y + 8}`, .42, dark ? [.20, .14, .34] : [.52, .34, .30], taper, ink, 1.3); }
        const m = y + 13.4, w = 7.8, tone = dark ? [.84, .53, .56] : [.77, .47, .45];
        if (joy || mood === 'wonder') return void lips(m, 7, tone);
        // Левый уголок чуть выше: спокойная полуулыбка.
        const L = m + (sad ? 1.5 : -.9), R = m + (sad ? 1.7 : -.3), rose = k => ([px, py]) => blend(tone, [1, .84, .82], k * Math.exp(-(((px - 99) / 3.4) ** 2) - ((py - m - 2.4) ** 2)));
        dome(outlines(`M${100 - w} ${L}C${100 - w * .6} ${m - 1.2} ${100 - w * .34} ${m - 2.9} ${100 - 1.5} ${m - 2.8}Q100 ${m - 2} ${100 + 1.5} ${m - 2.8}C${100 + w * .34} ${m - 2.9} ${100 + w * .6} ${m - 1.2} ${100 + w} ${R}Q${100 + w * .4} ${m + .5} 100 ${m + .5}Q${100 - w * .4} ${m + .5} ${100 - w} ${L}Z`, 9)[0], .8, () => blend(tone, [.45, .18, .22], .16), raised(.4), ink);
        dome(outlines(`M${100 - w * .9} ${(L + m) / 2 + .2}Q100 ${m + .9} ${100 + w * .9} ${(R + m) / 2 + .2}C${100 + w * .6} ${m + 3.5} ${100 + w * .32} ${m + 4.5} 100 ${m + 4.5}C${100 - w * .32} ${m + 4.5} ${100 - w * .6} ${m + 3.5} ${100 - w * .9} ${(L + m) / 2 + .2}Z`, 9)[0], 1.2, rose(.5), raised(.4), ink);
        line(`M${100 - w * 1.04} ${L - .1}Q${100 - w * .4} ${m + .5} 100 ${m + .6}Q${100 + w * .4} ${m + .5} ${100 + w * 1.04} ${R - .1}`, .42, [.34, .12, .15], taper, ink, 1.5);
      },
      cyclops() { ball(100, y - 1.6, 12.6, 6, 1, .5); brow(100, 1, y - 15, 15, 1.2); lips(y + 15, 5.4); },
      love() {
        for (const s of [-1, 1]) { const x = 100 + s * gap; if (shut) closed(x); else { const k = joy ? 1.16 : 1; flat(outlines(`M${x} ${y + 6 * k}C${x - 9 * k} ${y} ${x - 6.4 * k} ${y - 6.6 * k} ${x} ${y - 2.4 * k}C${x + 6.4 * k} ${y - 6.6 * k} ${x + 9 * k} ${y} ${x} ${y + 6 * k}Z`, 10)[0], 2.8, sad ? [.62, .46, .60] : [1, .22, .36], [x, y]); spot(x, -2.6, -2.4, 1); } } return true;
      },
      star() {
        for (const s of [-1, 1]) { const x = 100 + s * gap; if (shut) closed(x); else { flat(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2 - Math.PI / 2, r = (joy ? 7.6 : 6.8) * (.60 + .40 * Math.abs(Math.cos(a * 2.5 + Math.PI * 1.25)) ** 1.5); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }), 2.6, sad ? [.62, .60, .72] : [1, .80, .20], [x, y]); spot(x, -1.4, -1.8, .9); } } return true;
      },
      grumpy() {
        for (const s of [-1, 1]) { const x = 100 + s * gap; if (shut || joy) lid(x, s); else bead(x); if (!shut) line(`M${x - s * 6.6} ${y - (joy ? 8.6 : 5.4)}L${x + s * 6} ${y - (joy ? 10 : 9.6)}`, 1.5, NAVY, null, { pivot: [0, 0, 0], move: [0, 0, 8.3] }); }
        if (joy) return true; line(sad ? `M94 ${y + 10}Q100 ${y + 4} 106 ${y + 10}` : `M95 ${y + 7.4}Q100 ${y + 5.6} 105 ${y + 7.4}`, .95, NAVY);
      },
      vampire() {
        for (const s of [-1, 1]) { const x = 100 + s * gap; if (shut || joy) lid(x, s); else { bead(x); line(`M${x - s * 5} ${y - 7}Q${x} ${y - 9.4} ${x + s * 6.4} ${y - 10.6}`, .8, NAVY, null, { pivot: [0, 0, 0], move: [0, 0, 8.3] }); } }
        const m = y + 4.6; if (joy) disc(outlines(`M92 ${m}Q100 ${m + 1.6} 108 ${m}Q106 ${m + 8} 100 ${m + 8}Q94 ${m + 8} 92 ${m}Z`, 9)[0], .5, () => [.32, .06, .10], 8); else line(sad ? `M94 ${m + 4}Q100 ${m - 1} 106 ${m + 4}` : `M92 ${m}Q100 ${m + 5} 108 ${m}`, .85, NAVY);
        for (const s of [-1, 1]) { const x = 100 + s * 4.6, t = m + (sad ? 1.6 : 1.4); dome(outlines(`M${x - 1.9} ${t - .5}L${x + 1.9} ${t - .5}Q${x + 1.3} ${t + 3.6} ${x} ${t + 6}Q${x - 1.3} ${t + 3.6} ${x - 1.9} ${t - .5}Z`, 6)[0], .9, () => [1, 1, 1], raised(.7), ink); if (!dark) line(`M${x - 1.9} ${t - .3}Q${x - 1.3} ${t + 3.6} ${x} ${t + 6}Q${x + 1.3} ${t + 3.6} ${x + 1.9} ${t - .3}`, .38, NAVY, null, ink, .9); }
      },
      teeth() {
        for (const s of [-1, 1]) { const x = 100 + s * gap; if (shut || joy) lid(x, s); else bead(x); }
        const m = y + 4.6, h = sad ? 4 : joy ? 9 : 7, w = sad ? 7 : 9.6, edge = outlines(sad ? `M${100 - w} ${m + 5}Q100 ${m - 3} ${100 + w} ${m + 5}Q100 ${m + 2.4} ${100 - w} ${m + 5}Z` : `M${100 - w} ${m}Q100 ${m + 2} ${100 + w} ${m}Q${100 + w * .8} ${m + h} 100 ${m + h}Q${100 - w * .8} ${m + h} ${100 - w} ${m}Z`, 10)[0];
        disc(edge, .5, () => [1, .99, .96], 8); tube([...edge, edge[0]].map(p => on(p, .6)), .7, [.30, .14, .12], { ...ink, even: true });
        if (!sad) { for (const dx of [-6, -3, 0, 3, 6]) line(`M${100 + dx} ${m + .8}L${100 + dx * .92} ${m + h * (1 - Math.abs(dx) * .05) - .6}`, .28, [.66, .58, .56], null, ink, .7); line(`M${100 - w * .9} ${m + h * .46}Q100 ${m + h * .62} ${100 + w * .9} ${m + h * .46}`, .28, [.66, .58, .56], null, ink, .7); }
      },
    };
    if (REAL[face] && REAL[face]() !== true) return out.floats();
    if (!REAL[face]) for (const side of [-1, 1]) {
      const x = 100 + side * gap;
      if (shut) closed(x);
      else if (joy) happy(x);
      else if (face === 'beads' || face === 'moustache' || face === 'cat') bead(x);
      else if (face === 'big') big(x, side);
      else if (face === 'sleepy') sad ? dot(x, .9) : closed(x);
      else if (face === 'wink') side > 0 && !sad ? happy(x) : bead(x);
      else if (face === 'smile') sad || mood === 'wonder' ? dot(x) : happy(x);
      else dot(x, 1.1);
      if (face === 'lashes' || face === 'sleepy' && (shut || !sad && !joy)) {
        const low = shut || face === 'sleepy' ? 1 : joy ? -1 : -1, base = low > 0 ? 1.6 : joy ? -1.4 : -2.4;
        for (const [dx, k] of [[3.1, 1], [5.4, 1.15]]) arc([[x + side * dx, y + base + (low > 0 ? (dx > 4 ? -2 : .6) : (dx > 4 ? 2.2 : 0))], [x + side * (dx + 1.6 * k), y + base + low * 1.2], [x + side * (dx + 3 * k), y + base + low * (dx > 4 ? .2 : 3)]], .6);
      }
      if (face === 'glasses') {
        const ring = Array.from({ length: 41 }, (_, i) => [x + Math.cos(i / 40 * Math.PI * 2) * 9.2, y + Math.sin(i / 40 * Math.PI * 2) * 8.8]);
        tube(ring.map(p => on(p, 1.4)), .85, INK, { pivot: [0, 0, 0], move: [0, 0, 8], even: true });
        arc([[x + side * 9.2, y - 1.5], [x + side * 13, y - 2.6], [x + side * 17.5, y - 2.6]], .8, INK);
      }
      if (face === 'cat') for (const [from, to] of [[172.4, 169.4], [175.2, 175], [178, 180.6]]) arc([[100 + side * 21.5, from], [100 + side * 27, (from + to) / 2 - .6], [100 + side * 32.5, to]], .5);
      if (face === 'moustache') {
        const line = outlines(sad ? `M${100 + side * .6} 174.500C${100 + side * 5} 172.500 ${100 + side * 12} 175 ${100 + side * 14.5} 184.500` : `M${100 + side * .6} 175.500C${100 + side * 4} 172 ${100 + side * 9} 182 ${100 + side * 14.5} 178.500C${100 + side * 18} 176.200 ${100 + side * 17.5} 171.800 ${100 + side * 14.8} 172.600`, 10)[0];
        tube(line.map(p => on(p, .9)), 2.7, NAVY, { pivot: [0, 0, 0], move: [0, 0, 8], fat: t => (.62 + .75 * Math.sin(Math.min(1, t * 1.7) * Math.PI * .62)) * (1 - t ** 3 * .82) });
      }
    }
    if (face === 'glasses') arc([[95, y - 1], [100, y - 4.4], [105, y - 1]], .85, INK);
    if (face === 'cat') disc(oval(100, 172, 2.1, 1.5, 18), 1.6, () => [.98, .52, .50], 8);
    const drop = face === 'moustache' ? 8 : face === 'glasses' ? 4 : 0, m = 171 + drop;
    if (joy) { const k = face === 'moustache' ? .7 : 1; disc(outlines(`M${100 - 5.6 * k} ${m}Q100 ${m + 1.6} ${100 + 5.6 * k} ${m}Q${100 + 5 * k} ${m + 8 * k} 100 ${m + 8 * k}Q${100 - 5 * k} ${m + 8 * k} ${100 - 5.6 * k} ${m}Z`, 10)[0], .7, () => [.36, .12, .10], 8); disc(oval(100, m + 5.8 * k, 2.9 * k, 1.6 * k, 16), 1.2, () => [.98, .55, .48], 8); }
    else if (sad) arc([[96, m + 6], [100, m + 1.8], [104, m + 6]], face === 'moustache' ? .7 : .9);
    else if (mood === 'wonder') disc(oval(100, m + 4, 1.9, 2.4, 18), .8, () => NAVY, 8);
    else if (face === 'cat') { arc([[93.8, m + 3.4], [97, m + 7.6], [100, m + 2.8]], .8); arc([[100, m + 2.8], [103, m + 7.6], [106.2, m + 3.4]], .8); }
    else if (face === 'moustache') arc([[97, m + 2.6], [100, m + 5.6], [103, m + 2.6]], .75);
    else { arc([[94.8, m], [100, m + 6.2], [105.2, m]], .95); if (face === 'wink') dome(oval(101.6, m + 5, 2.3, 2.7, 20), 1.1, () => [1, .48, .47], raised(.4), { pivot: [0, 0, 0], move: [0, 0, 8] }); }
    return out.floats();
  }
  // Ручки крутятся в плече, ножки стоят на полу и тянутся за горшком.
  const MILK = [.965, .915, .875];
  const blob = (c, r, part) => {
    const vertices = [], faces = [], rows = 14, around = 22;
    for (let i = 0; i <= rows; i++) for (let k = 0; k < around; k++) {
      const el = (i / rows - .5) * Math.PI, az = k / around * Math.PI * 2;
      vertices.push([c[0] + Math.sin(az) * Math.cos(el) * r[0], c[1] + Math.sin(el) * r[1], c[2] + Math.cos(az) * Math.cos(el) * r[2]]);
      if (i) { const p = (i - 1) * around, n = (k + 1) % around; faces.push(p + k, p + around + k, p + n, p + n, p + around + k, p + around + n); }
    }
    mesh(vertices, vertices.map(() => MILK), faces, { ...part, solid: true });
  };
  for (const side of [-1, 1]) {
    const x = n => 100 + side * n, arm = { pivot: [x(37), 175, 9], move: [side, 0, 13], even: true }, leg = { pivot: [x(20), 210, 41], move: [side, 0, 14], even: true };
    tube([[36, 174.5], [40, 176.5], [43.6, 180], [46, 184.6], [47, 189.6], [47.2, 193]].map(([a, b]) => [x(a), b, 9 + (b - 174) * .22]), 4.3, MILK, arm);
    blob([x(47.4), 195.4, 13.6], [5.7, 6, 5.4], arm); blob([x(42.8), 192.4, 16], [2.3, 3.2, 2.3], arm);
    tube([[13, 203, 16], [15, 204.4, 25], [17.4, 205.6, 33], [19.4, 206, 40]].map(([a, b, c]) => [x(a), b, c]), 6.9, MILK, leg);
    blob([x(20), 203.6, 42], [7.4, 9, 5.6], { ...leg, move: [side, 0, 15] });
  }
  // Лейка и капли для полива. Пока не поливают, шейдер прячет их.
  const can = { solid: true, pivot: [0, 0, 0], move: [0, 0, 20], even: true }, lathe = (rows, part, tilt = p => p, around = 40) => {
    const vertices = [], faces = [];
    rows.forEach(([y, r], row) => { for (let k = 0; k < around; k++) { const a = k / around * Math.PI * 2; vertices.push(tilt([Math.sin(a) * r, y, Math.cos(a) * r])); if (row) { const p = (row - 1) * around, n = (k + 1) % around; faces.push(p + k, p + around + k, p + n, p + n, p + around + k, p + around + n); } } });
    mesh(vertices, vertices.map(() => MILK), faces, part);
  };
  lathe([[-10, 0], [-10, 7], [-11.2, 8.6], [-12.4, 9.6], [-11.4, 11.2], [-8, 12.4], [0, 13.6], [7, 14], [11, 13], [13, 9.6], [13.4, 0]], can);
  tube([[-11, 6, 0], [-16, 3.4, 0], [-20.5, -2, 0], [-24.4, -8.4, 0], [-28, -14, 0]], 2.5, MILK, can);
  { const a = .98, c = Math.cos(a), n = Math.sin(a); lathe([[-5.4, 0], [-5, 5.6], [-3.8, 6], [.5, 3.2], [3, 2.4]], can, ([x, y, z]) => [-28 + x * c + y * n, -14 - x * n + y * c, z], 28); }
  tube(Array.from({ length: 17 }, (_, i) => { const a = -2.5 + i / 16 * 3.5; return [7 + Math.cos(a) * 14.5, -5 + Math.sin(a) * 14.5, 0]; }), 1.9, MILK, can);
  for (let i = 0; i < 96; i++) {
    const splash = i > 71, v = [], faces = [], around = 7, rows = 5, r = splash ? .8 : 1.15 + (i * 7 % 5) * .16;
    for (let j = 0; j <= rows; j++) for (let k = 0; k < around; k++) { const el = (j / rows - .5) * Math.PI, az = k / around * Math.PI * 2; v.push([Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r]); if (j) { const p = (j - 1) * around, n = (k + 1) % around; faces.push(p + k, p + around + k, p + n, p + n, p + around + k, p + around + n); } }
    const dice = n => { const q = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return q - Math.floor(q); };
    mesh(v, v.map(() => [.5, .85, 1]), faces, { solid: true, pivot: [dice(1), dice(2) * 2 - 1, dice(3) * 2 - 1], move: [0, 0, splash ? 22 : 21] });
  }
  if (soft) return out.floats();

  // Дальние треугольники рисуются первыми, чтобы стекло просвечивало правильно.
  const raw = out.data, size = STRIDE * 3, far = Float64Array.from({ length: out.length / size }, (_, i) => raw[i * size + 2] + raw[i * size + STRIDE + 2] + raw[i * size + STRIDE * 2 + 2]);
  const order = Uint32Array.from(far, (_, i) => i).sort((a, b) => far[a] - far[b]);
  const sorted = new Float32Array(out.length);
  order.forEach((from, to) => sorted.set(raw.subarray(from * size, (from + 1) * size), to * size));
  return sorted;
}
