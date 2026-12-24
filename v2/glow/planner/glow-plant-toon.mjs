import { SHAPES, STRIDE, area, blend, hex, matrix, mul, numbers, outlines, put, triangulate } from './glow-plant-model.mjs';
import { toonArt } from './glow-plants-toon.mjs';

// Объёмная модель рисованного растения: горшок становится телом вращения, каждый лист отдельной изогнутой пластиной
// со своей глубиной, кактусы и камни выпуклыми телами, лицо ложится на горшок. Вершины того же вида, что в glow-plant-model.mjs.
const LEAF = 1, STIFF = 2, EYE = 3, POTTERY = 4, FACE = 8, SOIL = 9;
/** Радиус горшка на высоте y рисунка. */
const POT = [[148, 45], [150, 46.5], [156, 46], [158, 44], [172, 42.5], [188, 39], [200, 34], [207, 29], [212, 24]];

/** section 'body' даёт листья, 'face' горшок с землёй и лицом. */
export function toonModel(plant, mood, section = 'body') {
  const holder = document.createElement('template');
  holder.innerHTML = toonArt(plant, mood);
  const root = holder.content.querySelector('svg'), body = root.querySelector('.pl-body'), out = [];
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
  function mesh(vertices, colors, faces, part) {
    const normals = vertices.map(() => [0, 0, 0]);
    for (let i = 0; i < faces.length; i += 3) {
      const [a, b, c] = [vertices[faces[i]], vertices[faces[i + 1]], vertices[faces[i + 2]]];
      const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if (!part.solid && n[2] < 0) n = n.map(v => -v);
      for (const k of [faces[i], faces[i + 1], faces[i + 2]]) normals[k] = normals[k].map((v, j) => v + n[j]);
    }
    for (const k of faces) { const n = normals[k], len = Math.hypot(...n) || 1; out.push(...vertices[k], n[0] / len, n[1] / len, n[2] / len, ...colors[k], ...part.pivot, ...part.move, 0, 0, 0, 99); }
  }
  /** Длинные треугольники делятся пополам по самой длинной стороне, иначе свет на изгибе идёт полосами. */
  function sheet(outline, tint, place, part, detail = 15) {
    if (outline.length < 3) return;
    const points = [...outline], half = new Map(), faces = [], queue = triangulate(points), far = (a, b) => Math.hypot(points[a][0] - points[b][0], points[a][1] - points[b][1]);
    while (queue.length) {
      const [a, b, c] = queue.splice(-3), sizes = [far(a, b), far(b, c), far(c, a)], long = Math.max(...sizes);
      if (long <= detail || points.length > 900) { faces.push(a, b, c); continue; }
      const [p, q, r] = [[a, b, c], [b, c, a], [c, a, b]][sizes.indexOf(long)], key = Math.min(p, q) + ':' + Math.max(p, q);
      if (!half.has(key)) half.set(key, points.push([(points[p][0] + points[q][0]) / 2, (points[p][1] + points[q][1]) / 2]) - 1);
      const m = half.get(key);
      queue.push(p, m, r, m, q, r);
    }
    mesh(points.map(p => place(p)), points.map(p => tint(p)), faces, part);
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
    const vertices = [], colors = [], faces = [], sides = 7;
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], d = b.map((v, k) => v - a[k]), len = Math.hypot(...d) || 1;
      const u = [-d[1] / len, d[0] / len, 0], w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]].map(v => v / len);
      for (let s = 0; s < sides; s++) {
        const t = s / sides * Math.PI * 2, r = radius * (1 - .3 * i / points.length);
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
    const lean = fixed ? 0 : (stiff ? .3 : .5) * ((i + .5) / count * 2 - 1) + (stiff ? .12 : .2) * (i % 2 ? 1 : -1);
    return [leaf, { m, x, y, z: lean * Math.min(46, 10 + Math.hypot(x - 100, y - 148) * .75), lean, roll: fixed || stiff ? 0 : side * .24, stiff, fixed,
      part: { pivot: [x, y, 0], move: [side, Number(leaf.style.getPropertyValue('--n')) || 0, stiff ? STIFF : LEAF] } }];
  }));
  for (const pose of poses.values()) pose.part.pivot[2] = pose.z;
  const nearest = (x, y) => [...poses.values()].reduce((best, pose) => { const far = Math.hypot(pose.x - x, pose.y - y); return !best || far < best.far ? { far, pose } : best; }, null);

  let layer = 0;
  function draw(element, m, pose, depth) {
    depth += Number(element.dataset.up || 0);
    const own = mul(m, matrix(element.getAttribute('transform')));
    if (element.tagName.toLowerCase() === 'g') {
      let surface = null;
      const flower = element.children.length > 4 && element.lastElementChild.tagName.toLowerCase() === 'circle';
      for (const child of element.children) surface = draw(child, own, pose, depth + (flower && child === element.lastElementChild ? 4 : 0), surface) || surface;
      return null;
    }
    const lines = shape(element), stroke = element.getAttribute('stroke'), width = Number(element.getAttribute('stroke-width') || 0) || 3, fill = element.getAttribute('fill');
    const part = pose?.part || still, lift = depth + (layer += .012);
    const place = ([lx, ly], up = 0) => {
      if (!pose || pose.fixed) { const [x, y] = put(own, lx, ly); return [x, y, (pose?.z || 0) + lift + up]; }
      // Точка листа в его собственных осях: складка по жилке, изгиб по длине, затем крен и наклон.
      const [px, py] = put(pose.inner(own), lx, ly), along = Math.max(0, Math.min(1, -py / 110));
      let z = up + lift * .5 + (pose.stiff ? 0 : 15 * Math.sin(along * Math.PI) - 16 * along * along - Math.abs(px) * .2), x = px, y = py;
      [x, z] = [x * Math.cos(pose.roll) + z * Math.sin(pose.roll), z * Math.cos(pose.roll) - x * Math.sin(pose.roll)];
      [y, z] = [y * Math.cos(pose.lean) + z * Math.sin(pose.lean), z * Math.cos(pose.lean) - y * Math.sin(pose.lean)];
      const [wx, wy] = put(pose.m, x, y);
      return [wx, wy, pose.z + z * pose.size];
    };
    if (fill && fill !== 'none') for (const points of lines) {
      const tint = color(element, 'fill', points), tag = element.tagName.toLowerCase();
      if (tag === 'circle') dome(points, 4, tint, place, part);
      else if (tag === 'rect' && points.length) pose ? pose.surface = dome(points, 31, tint, place, part) : dome(points, 3, tint, (p, up) => { const [x, y] = put(own, ...p); return [x, y, nearest(x, y + 26).pose.z + 9 + up]; }, still);
      else if (tag === 'ellipse' && pose?.stiff) pose.surface = dome(points, 19, tint, place, part);
      else if (pose?.stiff) continue; // тень половины нужна только плоскому рисунку
      else if (!pose && element.parentElement !== body && !element.closest('[data-flower]')) dome(points, 20, tint, place, part);
      else sheet(points, tint, place, part, pose && pose.size > .4 && element.parentElement.classList.contains('pl-leaf') ? 15 : 40);
    }
    if (stroke) for (const points of lines) {
      const tint = color(element, 'stroke', points)();
      if (!pose || pose.fixed && !pose.stiff) {
        const flat = points.map(p => put(own, ...p)), end = flat[flat.length - 1], leaf = nearest(...end), z = !pose && leaf?.far < 2 ? leaf.pose.z : 0;
        tube(flat.map(([x, y], i) => [x, y, z * (i / (flat.length - 1)) ** 1.5]), width / 2, tint, part);
      } else {
        const on = pose.surface, dash = element.getAttribute('stroke-dasharray'), pale = blend(tint, [.35, .75, .55], pose.stiff ? .1 : .55);
        const parts = dash ? points.flatMap(([x, y]) => [-3, 3].map(d => [[x, y + d - .8], [x, y + d + .8]])) : [points];
        for (const line of parts) ribbon(line, width, () => pale, p => place(p, on ? on(p) : 2.4), part);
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
  if (section === 'body') { for (const child of children.slice(1, pot)) walk(child, [1, 0, 0, 1, 0, 0]); return new Float32Array(out); }

  // Горшок: внешняя стенка, бортик и земля. Круглый горшок свой, остальные формы общие со стеклянными.
  const [, profile, cross = () => 1] = plant.shape && plant.shape !== 'ball' && SHAPES[plant.shape] || ['', POT], lip = profile[0][1], own = profile !== POT;
  const wall = own ? [[148, lip - .5], [149, lip + 1.4], [154, Math.max(lip, profile[1][1]) + 1.2], [156, Math.max(lip, profile[1][1]) + .2], ...profile.filter(([y]) => y > 157)] : POT;
  const girth = y => { for (let i = 1; i < wall.length; i++) if (y <= wall[i][0]) { const [a, b] = [wall[i - 1], wall[i]]; return a[1] + (b[1] - a[1]) * Math.max(0, (y - a[0]) / (b[0] - a[0])); } return 24; };
  const tone = color(children[pot], 'fill', [[0, 0], [1, 1]]), rows = [[151, lip - 5, .08], [148, lip - 4, .02], ...wall.map(([y, r]) => [y, r, Math.max(0, .12 + (y - 148) / 64 * .62)]), [213, 0, .9]], sides = own ? 88 : 48;
  const vertices = [], colors = [], faces = [];
  rows.forEach(([y, r, t], row) => { for (let s = 0; s < sides; s++) {
    const a = s / sides * Math.PI * 2, k = r * cross(a);
    vertices.push([100 + Math.sin(a) * k, y, Math.cos(a) * k]); colors.push(blend(tone([t, t]), [1, 1, 1], y < 157 ? .16 : 0));
    if (row) { const p = (row - 1) * sides, n = (s + 1) % sides; faces.push(p + s, p + sides + s, p + n, p + n, p + sides + s, p + sides + n); }
  } });
  mesh(vertices, colors, faces, { ...still, solid: true, move: [0, 0, POTTERY] });
  if (plant.shape === 'ears') for (const side of [-1, 1]) for (const [k, up, shade] of [[1, 0, tone([.3, .3])], [.56, 2.6, [1, .62, .66]]]) {
    const ear = [[-11, 9], [-9.5, -2], [-5.5, -12], [-1.5, -17], [1.5, -17], [5.5, -12], [9.5, -2], [11, 9]].map(([x, y]) => [100 + side * 25 + (x + side * 1.5) * k, 146 + y * k]);
    dome(ear, 4.4 * k, () => shade, ([x, y], z) => [x, y, 26 + z + up], { ...still, solid: true, move: [0, 0, POTTERY] });
  }
  const soil = oval(100, 0, lip - 4.5, lip - 4.5, 28).map(([x, z]) => { const k = cross(Math.atan2(x - 100, z)); return [100 + (x - 100) * k, z * k]; });
  mesh([[100, 150, 0], ...soil.map(([x, z]) => [x, 151, z])], [[.24, .14, .1], ...soil.map(() => [.13, .07, .06])], soil.flatMap((_, i) => [0, 1 + i, 1 + (i + 1) % soil.length]), { ...still, solid: true, move: [0, 0, SOIL] });

  // Лицо ложится на круглый бок горшка.
  let raise = .5;
  function face(element, part) {
    if (element.tagName.toLowerCase() === 'g') { const x = numbers(element.style.transformOrigin)[0] || 100; for (const child of element.children) face(child, { pivot: [x, 175, 0], move: [0, 0, EYE] }); return; }
    const up = raise += .22, wrap = ([x, y]) => { const flat = girth(y), a = (x - 100) / (flat + up), r = flat * cross(a) + up; return [100 + Math.sin(a) * r, y, Math.cos(a) * r]; };
    const soft = Number(element.getAttribute('opacity') || 1), under = tone([.4, .4]);
    for (const points of shape(element)) {
      const fill = element.getAttribute('fill'), line = element.classList.contains('pl-line');
      if (fill && fill !== 'none' && !line) sheet(points, p => blend(under, color(element, 'fill', points)(p), soft), wrap, part);
      if (line || element.getAttribute('stroke')) ribbon(points, Number(element.getAttribute('stroke-width') || 3), () => element.style.stroke ? numbers(element.style.stroke).map(v => v / 255) : [.1, .07, .19], p => wrap(p), part);
    }
  }
  for (const child of children.slice(pot + 3)) face(child, { pivot: [0, 0, 0], move: [0, 0, FACE] });
  return new Float32Array(out);
}
