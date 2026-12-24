// Свет внутри карточки растения: преломлённые складки в цвете темы, поднимаются до уровня воды.
// Поверх стекла темы ложится только свет, тёмные места остаются прозрачными.
const VERTEX = 'attribute vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }';
const FRAGMENT = `precision highp float;
  uniform vec2 size; uniform float dense, level, seed, time, radius; uniform vec3 a1, a2, a3, a4;
  // Складка света: резкая грань с одной стороны, долгий мягкий спад с другой.
  float fold(float d, float soft) { return d < 0. ? exp(d * 15.) : 1. / (1. + d * soft); }
  // p.x — вдоль карточки, p.y — глубина под поверхностью: свет входит сверху, гнётся и гаснет ко дну.
  float light(vec2 p) {
    float t = time * .16 + seed * 6.283;
    vec2 w = p + .13 * vec2(sin(p.y * 2.9 + t), sin(p.x * 2.3 - t * .8 + 1.3));
    w += .035 * vec2(sin(w.y * 6.3 - t * 1.2), sin(w.x * 5.4 + t));
    float arc = length((w - vec2(.12 + .34 * seed, -.50)) * vec2(.74, 1.)) - .86;
    float bow = length((w - vec2(1.46 - .3 * seed, -.34)) * vec2(.86, 1.)) - .80;
    float ray = w.x - .62 - .34 * seed + w.y * .72;
    float glow = .74 * fold(-arc, 2.4) + .58 * fold(-bow, 2.9) + .30 * fold(ray, 3.4);
    glow = 1.32 * (1. - exp(-glow * .92));
    return glow * mix(1.10, .22, smoothstep(.02, .84, p.y));
  }
  vec3 tone(float v) {
    vec3 c = mix(a1 * .55, a2, smoothstep(.16, .58, v));
    c = mix(c, a3, smoothstep(.50, .92, v));
    c = mix(c, a4, smoothstep(.96, 1.34, v));
    return mix(c, vec3(1.), .5 * smoothstep(1.2, 1.6, v));
  }
  void main() {
    vec2 px = gl_FragCoord.xy / dense, mid = size * .5, at = px - mid;
    vec2 q = max(abs(at) - mid + radius, 0.);
    float depth = radius - length(q);
    vec2 away = length(q) > .001 ? normalize(q) * sign(at) : vec2(0.);
    if (q.x + q.y < .001) away = mid.x - abs(at.x) < mid.y - abs(at.y) ? vec2(sign(at.x), 0.) : vec2(0., sign(at.y));
    depth = min(depth, min(mid.x - abs(at.x), mid.y - abs(at.y)));
    float edge = pow(max(0., 1. - depth / 24.), 2.2);
    // Кромка гнёт свет внутрь, синий сильнее красного.
    vec3 v;
    // Сухая карточка остаётся стеклом: на дне последние капли света, выше слабые отсветы.
    float line = max(level * size.y, 9.) + 2.2 * sin(px.x * .045 + time * .5 + seed * 9.);
    float under = line - px.y, wet = smoothstep(-.6, .8, under);
    for (int i = 0; i < 3; i++) {
      vec2 p = (px - away * edge * (40. + 7. * float(i))) / size.y;
      v[i] = light(vec2(p.x, mix(1.12 - p.y, (line / size.y - p.y) / mix(max(line / size.y, .2), 1., .3), wet)));
    }
    float mean = dot(v, vec3(.34));
    vec3 c = tone(mean) * (.08 + .92 * smoothstep(.16, 1.05, mean));
    // Радужная кайма остаётся в пределах цветов темы.
    c += (v.r - v.b) * .9 * (v.r > v.b ? a2 : -a4) ;
    c *= mix(.5, 1., wet);
    // Под надписью стекло темнее, а грань воды гаснет, чтобы не зачёркивать слова.
    vec2 text = (px - vec2(62., size.y - 38.)) / vec2(92., 40.);
    // Поверхность: тонкая яркая грань, свет под ней рассеивается, над ней слабый отсвет.
    float top = smoothstep(1.02, .97, level) * (1. - .8 * exp(-pow(dot(text, text), 2.)));
    c += top * wet * (mix(a3, a4, .6) * .50 * exp(-under / 7.) + mix(a4, vec3(1.), .5) * .75 * exp(-abs(under - .8) * 1.3));
    c += top * (1. - wet) * a3 * .20 * exp(under / 15.);
    c += mix(.5, 1., wet) * a3 * edge * .30;
    c *= 1. - .62 * exp(-dot(text, text) * 1.1);
    c *= clamp(depth * dense + .5, 0., 1.);
    c = clamp(c, 0., 1.);
    float cover = clamp(max(c.r, max(c.g, c.b)) * 1.05, 0., 1.);
    gl_FragColor = vec4(min(c, cover), cover);
  }`;
/** Рисует ли процессор вместо видеокарты. Браузер не всегда сообщает об этом сам, поэтому смотрим и на имя драйвера. */
export function softwareGL(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
}
let kit;
function engine() {
  if (kit !== undefined) return kit;
  const settings = { antialias: false, depth: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' };
  const sheet = document.createElement('canvas'), gl = sheet.getContext('webgl', settings);
  if (!gl) return kit = null;
  const slow = softwareGL(gl); // без видеокарты свет рисуется один раз и не переливается
  const made = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) return kit = null;
  gl.useProgram(made);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(gl.getAttribLocation(made, 'at'));
  gl.vertexAttribPointer(gl.getAttribLocation(made, 'at'), 2, gl.FLOAT, false, 0, 0);
  const slot = Object.fromEntries(['size', 'dense', 'level', 'seed', 'time', 'radius', 'a1', 'a2', 'a3', 'a4'].map(name => [name, gl.getUniformLocation(made, name)]));
  // Телефон может забрать видеопамять: карточки хранят последний кадр, движок соберётся заново.
  sheet.addEventListener('webglcontextlost', () => { kit = undefined; });
  return kit = { sheet, gl, slot, slow };
}
const rgb = text => { const hex = text.trim().replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3'); return [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255 || 0); };
/** Число из id: у каждого растения свой рисунок света, и он не меняется. */
export const seedOf = id => { let sum = 7; for (const sign of id) sum = (sum * 31 + sign.charCodeAt(0)) % 9973; return sum / 9973; };
export const lightSlow = () => Boolean(engine()?.slow);
/** Рисует свет во все карточки: [{ canvas, level 0…1, seed 0…1 }]. */
export function paintLight(cards, root, time = 0) {
  const now = engine();
  if (!now || !cards.length) return false;
  const { gl, sheet, slot } = now, style = getComputedStyle(root), dense = Math.min(devicePixelRatio || 1, 2);
  for (const name of ['a1', 'a2', 'a3', 'a4']) gl.uniform3f(slot[name], ...rgb(style.getPropertyValue('--' + name)));
  for (const { canvas, level, seed } of cards) {
    const w = canvas.offsetWidth, h = canvas.offsetHeight, cw = Math.round(w * dense), ch = Math.round(h * dense);
    if (!w || !h) continue;
    if (sheet.width !== cw || sheet.height !== ch) { sheet.width = cw; sheet.height = ch; }
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    gl.viewport(0, 0, cw, ch);
    gl.uniform2f(slot.size, w, h);
    for (const [name, value] of Object.entries({ dense, level, seed, time, radius: 28 })) gl.uniform1f(slot[name], value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const pen = canvas.getContext('2d');
    pen.globalCompositeOperation = 'copy';
    pen.drawImage(sheet, 0, 0);
  }
  return true;
}
