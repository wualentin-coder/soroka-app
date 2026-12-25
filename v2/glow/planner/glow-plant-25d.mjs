import { softwareGL } from './glow-plants-light.mjs';
import { epicOf } from './glow-plants-epic.mjs';

// Живые 2.5D-монстрики Flow:
// — 5 студийных видов на нативной альфе + 1-шаговый RK2 оптический морф,
// — собственный 60fps цикл анимации (дыхание, взгляды, моргание, залупленный «Нежится», хрустальный полив),
// — голографическая фольга (перелив, микро-глиттер, фаска окна, блик стекла),
// — глубокий 4-слойный 3D-параллакс (углублённая комната-диорама + 24-шаговая карта глубины монстрика + искры).
export const WIDTH = 348, HEIGHT = 424;

const ALL_KEYS = ['thirst', 'parched', 'chill', 'drinking', 'joy', 'pet', 'sleep'];
const ALL_PAIRS = [];
for (let i = 0; i < ALL_KEYS.length; i++) {
  for (let j = i + 1; j < ALL_KEYS.length; j++) ALL_PAIRS.push([ALL_KEYS[i], ALL_KEYS[j]]);
}

const STATE_WATER = { thirst: 0.05, parched: 0.26, chill: 0.62, drinking: 0.80, joy: 0.96, pet: 0.72, sleep: 0.54 };
const ASSET_ROOT = new URL('../assets/plants-25d/', import.meta.url).href;

/** Подбирает ближайший из 5 студийных 2.5D-видов под любой вид каталога Flow. */
export function species25D(speciesId = '') {
  const id = String(speciesId || '').toLowerCase();
  if (/^monstera/.test(id)) return 'monstera';
  if (/^(spathiphyllum|anthurium|phalaenopsis|saintpaulia|hibiscus|gardenia|jasminum|cyclamen|pelargonium|rhododendron|fuchsia|bougain|impatiens|kalanchoe|guzmania|aechmea|vriesea)/.test(id)) return 'spathiphyllum';
  if (/^(alocasia|calathea|maranta|ctenanthe|stromanthe|begonia|fittonia|aglaonema|dieffenbachia|philodendron|epipremnum|scindapsus|syngonium|hypoestes|tradescantia)/.test(id)) return 'alocasia';
  if (/^(ficus|schefflera|pachira|crassula|peperomia|pilea|strelitzia|musa|hoya|hedera|cissus|polyscias|soleirolia|callisia)/.test(id)) return 'ficus';
  if (/^(zamioculcas|sansevieria|dracaena|yucca|beaucarnea|aloe|haworthia|gasteria|echeveria|sempervivum|aeonium|sedum|opuntia|mammillaria|euphorbia|asplenium|nephrolepis|adiantum|pteris|platycerium|chamaedorea|howea|dypsis|rhapis|livistona|cycas|chlorophytum|aspidistra|rhipsalis|lithops|ceropegia|senecio|rosmarinus|tillandsia|schlumbergera|other_dry)/.test(id)) return 'zamioculcas';
  return 'monstera';
}

/** Выбирает студийный кадр по настроению и влаге растения. */
export function stateKeyFor(mood = 'calm', droop = 0, wilt = 0, level = 0.62) {
  if (mood === 'bliss') return 'pet';
  if (mood === 'joy') return 'joy';
  if (mood === 'sleep') return 'sleep';
  if (mood === 'thirst' || wilt > 0.24) return 'thirst';
  if ((droop > 0.30 && level < 0.34) || level < 0.20) return 'parched';
  return 'chill';
}

/** Быстрый URL готового 2.5D-портрета на прозрачной альфе (для плиток списка, Плана, роста и фолбэка без WebGL). */
export function plant25DUrl(speciesId, mood = 'calm', droop = 0, wilt = 0, level = 0.62) {
  const sp = species25D(speciesId);
  const key = stateKeyFor(mood, droop, wilt, level);
  return `${ASSET_ROOT}${sp}/state-${key}.webp`;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = t => { const x = clamp(t, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

// [kind: 0 голография, 1 цветная фольга, 2 студия/сатин, 3 звёздная ночь, a1, a2, a3, a4]
const SCENE_PRESETS = {
  sunset: [1, '#5a183c', '#ff4d58', '#ff943d', '#ffe29c'],
  forest: [1, '#0b4030', '#169a68', '#5ee694', '#dcffc4'],
  ocean:  [1, '#0f287d', '#1f6ae8', '#48c8ff', '#ccf5ff'],
  rose:   [1, '#6e1644', '#df3e80', '#ff7fb5', '#ffe3f0'],
  night:  [3, '#13143c', '#3c3698', '#7e75eb', '#e8e4ff'],
  studio: [2, '#343b50', '#6d7894', '#b4bfd6', '#f2f4fa'],
  sage:   [2, '#1d3b2f', '#4e8a6b', '#91caa6', '#e6f6e8'],
};

function parseColor(str, fallback = [0.5, 0.5, 0.5]) {
  if (!str) return fallback;
  const s = String(str).trim();
  if (/^#[\da-f]{6}$/i.test(s)) return [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
  if (/^#[\da-f]{3}$/i.test(s)) return [1, 2, 3].map(i => parseInt(s[i] + s[i], 16) / 255);
  const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (m) return [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255];
  return fallback;
}

function readSceneStyle(sceneName) {
  if (sceneName && sceneName !== 'foil') {
    if (SCENE_PRESETS[sceneName]) {
      const [kind, ...hexes] = SCENE_PRESETS[sceneName];
      return { kind, colors: hexes.map(h => parseColor(h)) };
    }
    if (/^#[\da-f]{6}$/i.test(sceneName)) {
      const c = parseColor(sceneName);
      return {
        kind: 1,
        colors: [
          c.map(v => v * 0.34),
          c.map(v => v * 0.82),
          c.map(v => Math.min(1, v * 1.08 + 0.06)),
          c.map(v => v + (1 - v) * 0.64),
        ],
      };
    }
  }
  const el = document.querySelector('#phone') || document.documentElement;
  const cs = getComputedStyle(el);
  return {
    kind: 0,
    colors: [
      parseColor(cs.getPropertyValue('--a1'), [0.48, 0.17, 1.0]),
      parseColor(cs.getPropertyValue('--a2'), [1.0, 0.24, 0.43]),
      parseColor(cs.getPropertyValue('--a3'), [1.0, 0.54, 0.12]),
      parseColor(cs.getPropertyValue('--a4'), [1.0, 0.83, 0.42]),
    ],
  };
}

const VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FS = `
precision highp float;
varying vec2 vUv;

uniform sampler2D uColorA, uColorB, uSleepCol;
uniform sampler2D uDepthA, uDepthB;
uniform sampler2D uFlow;
uniform float uMix, uHasFlow, uFlowSwap, uReady;
uniform vec2 uRes, uTilt, uHeadLook, uLeafLag;
uniform vec3 uA1, uA2, uA3, uA4;
uniform float uTime, uParallax, uSpin, uSeed, uTier, uSceneKind;
uniform float uBreath, uSway, uHop, uSquash, uRock, uArmWave;
uniform float uBlink, uHappy, uWater, uSlosh, uPour, uPourHead, uPourTail, uPourImpact;
uniform float uThirst, uSleep, uPet, uPetPhase, uPulse, uMotionGlow, uEpic, uFlash;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec2 foilWarp(vec2 p) {
  for (int i = 1; i < 4; i++) {
    float n = float(i);
    p += vec2(
      sin(p.y * 1.75 * n + uSeed * 6.0 + n + uTime * 0.14) + uTilt.x * 0.28,
      cos(p.x * 1.55 * n + uSeed * 9.5 - n - uTime * 0.11) + uTilt.y * 0.28
    ) * (0.40 / n);
  }
  return p;
}

// Коллекционная голографическая фольга Flow (гармонизирована с палитрой Digital Magic и выбранной сценой)
vec3 holoFilm(vec2 at) {
  vec2 uv = at / 348.0 + vec2(0.5, 0.65);
  vec2 p = foilWarp(uv * 1.25 + vec2(uSeed * 2.0, 0.0) + uTilt * 0.30);
  float phase = p.x * 0.58 + p.y * 0.44 + dot(uTilt, vec2(0.72, 0.48)) + uSpin * 1.4;
  float wave = sin(phase * 5.2);
  vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (phase * 1.22 + vec3(0.02, 0.35, 0.68)));
  float light = smoothstep(-0.18, 1.0, sin(p.x * 2.45 - p.y * 1.55 + uTilt.x * 3.1 + uTilt.y * 1.2));
  float deep = smoothstep(0.02, 1.0, sin(p.y * 2.15 + p.x * 1.15 + 1.8 - uTilt.y * 2.4));

  // Базовая переливчатая фольга: лаванда / розовый / циан + акцент темы Flow
  vec3 base = mix(vec3(0.46, 0.38, 0.92), vec3(0.95, 0.48, 0.86), smoothstep(-0.85, 0.55, wave));
  base = mix(base, vec3(0.32, 0.88, 1.0), smoothstep(0.05, 0.92, sin(phase * 5.2 + 2.3)));
  base = mix(base, mix(uA2, uA3, 0.55), 0.28);
  base = mix(base, mix(uA1 * 0.72, vec3(0.14, 0.12, 0.40), 0.48), deep * 0.74);
  base = mix(base, vec3(1.0, 0.97, 1.0), light * light * 0.66);

  // Резкий призматический блик при наклоне
  float prismEdge = 1.0 - smoothstep(0.0, 0.16, abs(fract(phase * 1.18 + 0.14) - 0.5));
  base = mix(base, rainbow * vec3(1.22, 1.12, 1.18) + 0.06, prismEdge * (0.36 + 0.16 * uTier));

  // Если выбрана цветная/сатиновая сцена — сохраняем её тон в фольге, не убивая перелив
  if (uSceneKind > 0.5 && uSceneKind < 2.5) {
    float lum = dot(base, vec3(0.3, 0.59, 0.11));
    vec3 tinted = mix(uA1 * 0.85, mix(uA3, uA4, 0.55), smoothstep(0.28, 0.95, lum));
    base = mix(tinted, base, uSceneKind > 1.5 ? 0.22 : 0.46);
    base += rainbow * prismEdge * (uSceneKind > 1.5 ? 0.12 : 0.26);
  } else if (uSceneKind > 2.5) {
    float lum = dot(base, vec3(0.3, 0.59, 0.11));
    base = mix(vec3(0.07, 0.07, 0.20), uA3 * 0.95, smoothstep(0.35, 0.98, lum)) + rainbow * prismEdge * 0.28;
  }

  // Микро-глиттер голографической плёнки (искрится при повороте карточки)
  vec2 grid = uv * 68.0;
  vec2 cell = floor(grid);
  float s = hash(cell + uSeed * 7.3);
  float t = hash(cell + 19.7);
  float dotMask = 1.0 - smoothstep(0.0, 0.14 + 0.28 * t, length(fract(grid) - 0.5 - 0.30 * (vec2(s, t) - 0.5)));
  float thresh = uTier > 2.5 ? 0.83 : uTier > 1.5 ? 0.88 : 0.91;
  float spark = step(thresh, s) * dotMask * pow(max(0.0, sin(t * 58.0 + uTilt.x * 10.5 + uTilt.y * 8.0 + uTime * 1.1)), 5.0);
  base += mix(rainbow, vec3(1.0), 0.55) * spark * (0.95 + 0.45 * uEpic);

  return base;
}

float potHalfWidth(float y) {
  float t = clamp((y - 0.505) / 0.300, 0.0, 1.0);
  float baseW = mix(0.106, 0.064, t * t);
  return baseW + exp(-pow((t - 0.58) * 2.35, 2.0)) * 0.050;
}

float streamCenterX(float y) {
  float h = clamp((0.55 - y) / 0.58, 0.0, 1.0);
  float wobble = sin(y * 26.0 - uTime * 16.0) * 0.0028 * smoothstep(0.02, 0.45, y);
  return 0.500 + 0.25 * pow(h, 1.65) + wobble;
}

float fold(float d, float soft) { return d < 0.0 ? exp(d * 12.0) : 1.0 / (1.0 + d * soft); }
float flowCaustic(vec2 p, float t) {
  vec2 w = p + 0.13 * vec2(sin(p.y * 2.6 + t), cos(p.x * 2.2 - t * 0.8 + 1.1));
  w += 0.035 * vec2(sin(w.y * 5.2 - t * 1.1), sin(w.x * 4.8 + t));
  float a = length((w - vec2(0.18, -0.25)) * vec2(0.75, 1.0)) - 0.78;
  float b = length((w - vec2(1.18, -0.18)) * vec2(0.84, 1.0)) - 0.70;
  float g = 0.70 * fold(-a, 2.4) + 0.54 * fold(-b, 2.9);
  return 1.15 * (1.0 - exp(-g * 0.92));
}

vec2 readFlowHalf(vec2 uv, float rightHalf) {
  vec2 c = clamp(uv, 0.002, 0.998);
  vec2 fuv = vec2(mix(0.003 + rightHalf * 0.5, 0.497 + rightHalf * 0.5, c.x), c.y);
  return (texture2D(uFlow, fuv).rg - 0.5) * 0.32;
}

void computeMorphUvs(vec2 uv, out vec2 uvA, out vec2 uvB) {
  if (uHasFlow < 0.5 || uMix < 0.001 || uMix > 0.999) {
    uvA = clamp(uv, 0.002, 0.998);
    uvB = uvA;
    return;
  }
  float halfAB = uFlowSwap;
  float halfBA = 1.0 - uFlowSwap;
  vec2 f1A = readFlowHalf(uv, halfAB);
  vec2 f2A = readFlowHalf(uv - f1A * (0.5 * uMix), halfAB);
  uvA = clamp(uv - f2A * uMix, 0.002, 0.998);

  float invT = 1.0 - uMix;
  vec2 f1B = readFlowHalf(uv, halfBA);
  vec2 f2B = readFlowHalf(uv - f1B * (0.5 * invT), halfBA);
  uvB = clamp(uv - f2B * invT, 0.002, 0.998);
}

float sampleDepth(vec2 uv) {
  vec2 uvA, uvB;
  computeMorphUvs(uv, uvA, uvB);
  return mix(texture2D(uDepthA, uvA).r, texture2D(uDepthB, uvB).r, uMix);
}

vec4 sampleStateColor(vec2 uv) {
  vec2 uvA, uvB;
  computeMorphUvs(uv, uvA, uvB);
  vec4 ca = texture2D(uColorA, uvA);
  vec4 cb = texture2D(uColorB, uvB);
  vec3 premA = ca.rgb * ca.a;
  vec3 premB = cb.rgb * cb.a;
  float a = mix(ca.a, cb.a, uMix);
  float mid = sin(uMix * 3.14159);
  float aClean = mix(a, smoothstep(0.06, 0.92, a), mid * 0.45);
  vec3 rgb = a > 0.002 ? mix(premA, premB, uMix) / a : vec3(0.0);
  return vec4(rgb, aClean);
}

vec2 applyLive2DRig(vec2 uv) {
  vec2 pivot = vec2(0.50, 0.862);
  vec2 d = uv - pivot;
  d.y += uHop;

  float hK = smoothstep(0.02, 0.34, -d.y);
  float rockAng = (uRock + uHeadLook.x * 0.055) * hK;
  float cr = cos(rockAng), sr = sin(rockAng);
  d = vec2(d.x * cr - d.y * sr, d.x * sr + d.y * cr);

  float bellyZone = exp(-pow((uv.y - 0.67) * 4.0, 2.0));
  float s = uSquash + uBreath * 0.034;
  d.y /= (1.0 + s * (0.72 + 0.58 * bellyZone));
  d.x /= (1.0 - s * 0.56 * (0.48 + 0.68 * bellyZone));

  vec2 w = pivot + d;

  float faceMask = exp(-dot((w - vec2(0.50, 0.61)) * vec2(5.2, 6.2), (w - vec2(0.50, 0.61)) * vec2(5.2, 6.2)));
  w -= uHeadLook * vec2(0.019, 0.013) * faceMask;

  float armWaveAmt = (uBreath * 0.085 * (1.0 - uPet * 0.85)) + uArmWave;
  vec2 shL = vec2(0.355, 0.625);
  float maskL = smoothstep(0.375, 0.315, w.x) * smoothstep(0.51, 0.58, w.y) * smoothstep(0.80, 0.72, w.y);
  if (maskL > 0.001) {
    float aL = armWaveAmt * maskL;
    float ca = cos(aL), sa = sin(aL);
    vec2 pL = w - shL;
    w = shL + vec2(pL.x * ca - pL.y * sa, pL.x * sa + pL.y * ca);
  }
  vec2 shR = vec2(0.645, 0.625);
  float maskR = smoothstep(0.625, 0.685, w.x) * smoothstep(0.51, 0.58, w.y) * smoothstep(0.80, 0.72, w.y);
  if (maskR > 0.001) {
    float aR = -armWaveAmt * maskR;
    float ca = cos(aR), sa = sin(aR);
    vec2 pR = w - shR;
    w = shR + vec2(pR.x * ca - pR.y * sa, pR.x * sa + pR.y * ca);
  }

  float crown = smoothstep(0.51, 0.28, w.y);
  if (crown > 0.001) {
    float phase = w.x * 5.8 + w.y * 3.6;
    float breezeCalmX = sin(uTime * 1.55 + phase) * 0.0145 + sin(uTime * 2.75 - w.x * 8.2) * 0.0048;
    float breezeCalmY = cos(uTime * 1.75 + w.x * 4.8) * 0.0072;
    float breezePetX  = sin(uPetPhase + phase * 0.55) * 0.0115;
    float breezePetY  = cos(uPetPhase * 2.0 + w.x * 3.2) * 0.0056;
    float breezeX = mix(breezeCalmX, breezePetX, uPet);
    float breezeY = mix(breezeCalmY, breezePetY, uPet);
    float waterShake = sin(uTime * 13.0 + w.x * 11.0) * 0.0105 * uPour;
    w.x -= (breezeX * (1.0 + uSway * 0.65) + waterShake + uLeafLag.x * 0.062) * crown;
    w.y -= (breezeY + uLeafLag.y * 0.044) * crown;
  }

  return w;
}

// 24-шаговый parallax occlusion mapping по карте глубины для осязаемого 3D-объёма монстрика
vec2 depthParallax(vec2 baseUv, vec2 tilt) {
  vec2 maxShift = tilt * vec2(-0.068, 0.052) * uParallax;
  const int STEPS = 24;
  float stepD = 1.0 / float(STEPS);
  vec2 deltaUv = maxShift * stepD;

  vec2 curUv = baseUv + maxShift * 0.46;
  float curLayer = 1.0;
  float mapDepth = sampleDepth(curUv);
  vec2 prevUv = curUv;
  float prevDiff = curLayer - mapDepth;

  for (int i = 0; i < STEPS; i++) {
    if (curLayer <= mapDepth) break;
    prevUv = curUv;
    prevDiff = curLayer - mapDepth;
    curUv -= deltaUv;
    curLayer -= stepD;
    mapDepth = sampleDepth(curUv);
  }
  float afterDiff = mapDepth - curLayer;
  float weight = clamp(afterDiff / max(0.0001, afterDiff + prevDiff), 0.0, 1.0);
  return mix(curUv, prevUv, weight);
}

void main() {
  vec2 at = (vUv - 0.5) * vec2(${WIDTH}.0, ${HEIGHT}.0);
  vec4 win = vec4(0.0, 52.0, 161.0, 148.0);
  float winCorner = 27.0;
  float hole = sdBox(at - win.xy, win.zw, winCorner);
  vec2 lamp = normalize(vec2(sin(uTilt.x * 2.6 + 0.45), cos(uTilt.x * 2.6 + 0.45) + uTilt.y));

  // ── ВНЕШНЯЯ ГОЛОГРАФИЧЕСКАЯ РАМКА КАРТОЧКИ ──
  if (hole >= 0.0) {
    vec3 color = holoFilm(at);
    // Металлическая фаска вокруг утопленного окна
    float bevel = 1.0 - smoothstep(1.2, 6.2, hole);
    vec2 out2 = normalize((at - win.xy) / win.zw + 1e-4);
    float bevelLit = smoothstep(-0.75, 0.85, -dot(out2, lamp));
    color = mix(color, mix(vec3(0.10, 0.08, 0.24), vec3(1.0, 0.99, 1.0), bevelLit), bevel * 0.86);

    // Внешняя кромка карточки (бегущий блик от наклона)
    float d = -sdBox(at, vec2(${WIDTH / 2}.0, ${HEIGHT / 2}.0), 38.0);
    float run = pow(max(0.0, dot(normalize(at / vec2(${WIDTH / 2}.0, ${HEIGHT / 2}.0) + 1e-4), lamp)), 2.6);
    color = mix(color, vec3(1.0), (1.0 - smoothstep(1.0, 2.8, d)) * (0.36 + 0.64 * run));
    color += exp(-d * 0.13) * run * 0.48;

    // Тёплое затемнение нижней полосы под стеклом плашек .plplates для контраста шрифта
    float lowerBand = smoothstep(-76.0, -112.0, at.y);
    color = mix(color, color * vec3(0.46, 0.44, 0.58), lowerBand * 0.58);

    // Эпическое сияние по кромке
    color += mix(uA3, uA4, 0.5) * uEpic * (exp(-hole * 0.24) * 0.65 + exp(-d * 0.30) * 0.42 * (0.7 + 0.3 * sin(uTime * 2.2 + at.y * 0.03)));
    color += (hash(gl_FragCoord.xy + uSeed * 7.0) - 0.5) * 0.028;
    color = mix(color, mix(uA4, vec3(1.0), 0.72), clamp(uFlash, 0.0, 0.85));
    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
    return;
  }

  // ── ВНУТРИ УТОПЛЕННОГО 3D-ОКНА: РЕАЛЬНАЯ КОМНАТА-ДИОРАМА ──
  float DEPTH = 195.0;
  float around = uTilt.x * 0.48 + uSpin * 1.1;
  float up = clamp(uTilt.y * 0.34 + 0.12, -0.36, 0.56);
  vec3 eye = vec3(-sin(around) * 680.0 * cos(up), sin(up) * 580.0, max(0.35, cos(around)) * 680.0 * cos(up));

  vec3 ray = vec3(at, 0.0) - eye;
  vec3 to = vec3(win.x + sign(ray.x) * win.z, win.y + sign(ray.y) * win.w, -DEPTH);
  vec3 farT = (to - eye) / (ray + vec3(1e-6));
  float tHit = min(farT.z, min(farT.x, farT.y));
  vec3 hit = eye + ray * tHit;
  vec2 in2 = hit.xy - win.xy;
  float inside = clamp(-hit.z / DEPTH, 0.0, 1.0);

  vec3 bg;
  if (tHit == farT.z) {
    // Задняя стена диорамы: глубокий бархатный обсидиан + живые ауры Flow + нежный голографический отсвет
    vec2 bUv = in2 / (win.zw * 2.0) + 0.5;
    vec2 bp = (bUv - 0.5) * vec2(1.09, 1.0);
    vec3 roomBase = uSceneKind > 1.5 && uSceneKind < 2.5
      ? mix(uA1 * 0.32, uA2 * 0.34, smoothstep(0.0, 1.0, bUv.y))
      : vec3(0.036, 0.036, 0.064);

    vec3 wallFoil = holoFilm(hit.xy * 0.92);
    float foilAmt = uSceneKind < 0.5 ? 0.24 : uSceneKind < 1.5 ? 0.22 : uSceneKind > 2.5 ? 0.14 : 0.10;
    bg = mix(roomBase, roomBase + wallFoil * 0.65, foilAmt);

    float cVal = flowCaustic(bUv * 1.25 + uTilt * 0.18, uTime * 0.22);
    float aura1 = exp(-dot((bp - vec2(0.0, 0.04)) * vec2(1.05, 0.95), (bp - vec2(0.0, 0.04)) * vec2(1.05, 0.95)) * 3.4);
    float aura2 = exp(-dot((bp - vec2(-0.26, 0.16)) * 1.35, (bp - vec2(-0.26, 0.16)) * 1.35) * 4.2);
    float aura3 = exp(-dot((bp - vec2( 0.26, 0.10)) * 1.35, (bp - vec2( 0.26, 0.10)) * 1.35) * 4.2);

    bg += uA3 * aura2 * (0.24 + 0.12 * uHappy + 0.10 * uMotionGlow + 0.16 * uEpic) * (1.0 - uThirst * 0.58) * (1.0 - uSleep * 0.40);
    bg += uA1 * aura3 * (0.30 + 0.10 * uHappy + 0.14 * uEpic);
    bg += mix(uA2, uA3, 0.55) * aura1 * (0.16 + 0.16 * uHappy + 0.12 * uPour + 0.14 * uEpic) * (1.0 - uThirst * 0.52);
    bg += mix(uA3, uA4, 0.55) * pow(max(0.0, cVal - 0.40), 2.0) * (0.10 + 0.08 * uEpic) * smoothstep(0.95, 0.15, length(bp));

    // Звёзды в ночной теме
    if (uSceneKind > 2.5) {
      vec2 sg = hit.xy / 14.0;
      vec2 scell = floor(sg);
      float ss = hash(scell + 3.0), sr = hash(scell + 41.0);
      bg += step(0.76, ss) * (1.0 - smoothstep(0.02, 0.06 + 0.08 * sr, length(fract(sg) - 0.5 - 0.35 * (vec2(sr, hash(scell + 9.0)) - 0.5))))
          * (0.55 + 0.45 * sin(sr * 40.0 + uTilt.x * 7.0 + uTilt.y * 5.0 + uTime)) * vec3(1.0, 0.96, 0.88) * 0.72;
    }

    // Мягкое затенение углов диорамы (подчёркивает реальную глубину коробочки)
    vec2 corners = win.zw - abs(in2);
    bg *= mix(0.46, 1.0, smoothstep(-4.0, 44.0, min(corners.x, corners.y)));
  } else if (tHit == farT.y && ray.y < 0.0) {
    // 3D-ПОЛ ДИОРАМЫ с перспективной тенью и каустическим кольцом под ножками монстрика
    vec3 floorFoil = holoFilm(vec2(hit.x, win.y - win.w + hit.z * 0.85));
    bg = mix(vec3(0.045, 0.046, 0.082), floorFoil * 0.46, 0.38) * (0.94 - 0.32 * inside);
    vec2 feetPos = vec2(in2.x, hit.z + 82.0) / vec2(66.0, 44.0);
    float dFeet = length(feetPos);
    float lift = clamp(1.0 - uHop * 9.0, 0.30, 1.0);
    float ao = exp(-dFeet * dFeet * 2.1) * 0.84 * lift * uReady;
    float causticPool = exp(-pow((dFeet - 0.72) * 3.0, 2.0)) * smoothstep(1.6, 0.25, dFeet) * uReady;
    bg *= (1.0 - ao * 0.80);
    bg += mix(uA3, uA4, 0.55) * causticPool * (0.20 + 0.28 * uWater + 0.18 * uHappy) * (1.0 - uThirst * 0.85);
    bg *= mix(0.55, 1.0, smoothstep(0.0, 42.0, min(win.z - abs(in2.x), hit.z + DEPTH)));
  } else {
    // 3D-БОКОВЫЕ СТЕНЫ И ПОТОЛОК ДИОРАМЫ (видны при наклоне — мгновенный эффект глубины!)
    vec2 wallCoord = tHit == farT.x
      ? vec2(win.x + sign(ray.x) * (win.z - hit.z), hit.y)
      : vec2(hit.x, win.y + win.w - hit.z);
    vec3 wallFoil = holoFilm(wallCoord);
    float wallTone = tHit == farT.x ? mix(0.46, 0.22, inside) : 0.20;
    bg = mix(vec3(0.032, 0.030, 0.062), wallFoil, 0.52) * wallTone;
    bg += mix(uA2, uA3, 0.5) * (0.06 + 0.12 * (1.0 - inside) + 0.14 * uEpic);
  }

  // Тень у самой кромки окна внутри коробки
  bg *= mix(0.58, 1.0, smoothstep(0.0, 14.0, -hole + lamp.y * 3.5));

  // ── 2.5D МОНСТРИК В СРЕДНЕМ ПЛАНЕ ДИОРАМЫ ──
  vec2 wUv = (at - win.xy) / (win.zw * 2.0) + 0.5;
  vec2 midShift = uTilt * vec2(0.038, -0.028) * uParallax;
  vec2 artBase = vec2((wUv.x - 0.5) * 1.088 * 0.96 + 0.5, (1.0 - wUv.y) * 0.96 - 0.024) - midShift;
  vec2 riggedUv = applyLive2DRig(artBase);
  vec2 uv = depthParallax(riggedUv, uTilt);
  float inBounds = step(0.002, uv.x) * step(uv.x, 0.998) * step(0.002, uv.y) * step(uv.y, 0.998);

  vec4 st = sampleStateColor(uv);
  float alpha = st.a * inBounds * uReady;
  vec3 cCol = st.rgb;

  // Естественное моргание
  if (uBlink > 0.01 && uHappy < 0.25 && uSleep < 0.25 && alpha > 0.01) {
    float eL = length((uv - vec2(0.431, 0.604)) / vec2(0.034, 0.036));
    float eR = length((uv - vec2(0.572, 0.601)) / vec2(0.034, 0.036));
    float eyeMask = max(smoothstep(1.15, 0.70, eL), smoothstep(1.15, 0.70, eR));
    if (eyeMask > 0.001) {
      vec3 sleepRgb = texture2D(uSleepCol, clamp(uv, 0.002, 0.998)).rgb;
      cCol = mix(cCol, sleepRgb, eyeMask * uBlink);
    }
  }

  // Нормали по карте глубины для живого освещения, стеклянного блика и фольгового рефлекса
  vec2 texel = vec2(1.0 / 360.0);
  float dL = sampleDepth(uv - vec2(texel.x, 0.0));
  float dR = sampleDepth(uv + vec2(texel.x, 0.0));
  float dU = sampleDepth(uv - vec2(0.0, texel.y));
  float dD = sampleDepth(uv + vec2(0.0, texel.y));
  vec3 N = normalize(vec3((dL - dR) * 2.5, (dD - dU) * 2.5, 0.42));
  vec3 V = normalize(vec3(uTilt.x * 0.68, -uTilt.y * 0.55, 1.0));
  float fres = pow(1.0 - max(0.0, dot(N, V)), 2.3);

  // ── ФИЗИЧЕСКАЯ ВОДА И ПЛЕСКАЮЩИЙСЯ МЕНИСК ВНУТРИ МАТОВОГО СТЕКЛЯННОГО ГОРШКА ──
  float hw = potHalfWidth(uv.y);
  float dxPot = (uv.x - 0.50) / max(hw, 0.06);
  float inPot = smoothstep(hw + 0.006, hw - 0.012, abs(uv.x - 0.50))
              * smoothstep(0.500, 0.520, uv.y)
              * smoothstep(0.812, 0.790, uv.y) * alpha;

  float eyeProtL = smoothstep(0.022, 0.038, length(uv - vec2(0.431, 0.596)));
  float eyeProtR = smoothstep(0.022, 0.038, length(uv - vec2(0.571, 0.596)));
  float pawProtL = smoothstep(0.032, 0.056, length((uv - vec2(0.376, 0.686)) * vec2(0.76, 1.35)));
  float pawProtR = smoothstep(0.032, 0.056, length((uv - vec2(0.624, 0.686)) * vec2(0.76, 1.35)));
  float cavityMask = inPot * eyeProtL * eyeProtR * mix(1.0, pawProtL * pawProtR, uPet);

  float baseSurfY = mix(0.808, 0.622, clamp(uWater, 0.0, 1.0));
  float waterPresence = smoothstep(0.07, 0.17, uWater);

  if (cavityMask > 0.002) {
    float waveCalm = sin(dxPot * 4.5 + uTime * 2.8) * 0.0024 + cos(dxPot * 8.2 - uTime * 3.9) * 0.0013;
    float waveImpact = sin(abs(dxPot) * 19.0 - uTime * 16.0) * exp(-abs(dxPot) * 1.35) * 0.0085 * uPourImpact;
    float waveSlosh = dxPot * uSlosh * 0.058;
    float curveFront = (1.0 - dxPot * dxPot) * 0.0085;
    float curveBack  = -(1.0 - dxPot * dxPot) * 0.0065;
    float surfFront = baseSurfY + waveSlosh + waveCalm + waveImpact + curveFront;
    float surfBack  = baseSurfY + waveSlosh * 0.85 - waveCalm * 0.55 + curveBack;
    // Мягкий headroom — стекло не выгорает в белое пятно, сохраняя прозрачность и читаемость пузырьков
    vec3 headroom = clamp(1.0 - cCol * 0.88, 0.08, 0.78);

    if (waterPresence > 0.005) {
      float submerged = smoothstep(surfFront - 0.008, surfFront + 0.009, uv.y) * cavityMask * waterPresence;
      float depthBelow = clamp((uv.y - surfFront) / max(0.04, 0.808 - surfFront), 0.0, 1.0);
      float glassWallRefr = pow(clamp(abs(dxPot), 0.0, 1.0), 2.3);

      float caust = 0.5 + 0.5 * sin(uv.x * 36.0 + uTime * 2.8 + uTilt.x * 5.5 + sin(uv.y * 24.0 - uTime * 2.2))
                              * cos(uv.y * 28.0 - uTime * 2.3 + uSlosh * 6.0);
      float heartPulse = mix(0.5 + 0.5 * sin(uTime * (uSleep > 0.5 ? 1.15 : 2.1)),
                             0.5 + 0.5 * cos(uPetPhase * 2.0), uPet);
      vec3 aquaCol = vec3(0.26, 0.82, 0.98);
      vec3 liqTint = mix(mix(uA3, aquaCol, 0.52), mix(uA4, vec3(0.72, 0.96, 1.0), 0.55), 0.35 + 0.25 * (1.0 - depthBelow));
      vec3 freshTint = mix(liqTint, aquaCol, 0.38 * uPourImpact);
      // Лёгкая окраска толщи воды без пересвета
      cCol = mix(cCol, cCol * vec3(0.84, 0.95, 1.04) + freshTint * 0.24, submerged * (0.34 + 0.26 * uPourImpact));
      float fillGlow = 0.045 + 0.045 * heartPulse + 0.065 * caust + 0.11 * uPourImpact + 0.04 * uPulse;
      cCol += freshTint * headroom * submerged * (fillGlow * (0.72 + 0.40 * (1.0 - depthBelow)) + glassWallRefr * (0.09 + 0.13 * uPourImpact));

      float topPlane = smoothstep(surfBack - 0.004, surfBack + 0.004, uv.y)
                     * smoothstep(surfFront + 0.005, surfFront - 0.003, uv.y) * cavityMask * waterPresence;
      float frontRim = exp(-pow((uv.y - surfFront) * 150.0, 2.0)) * cavityMask * waterPresence;
      float backRim  = exp(-pow((uv.y - surfBack) * 175.0, 2.0)) * cavityMask * waterPresence;
      float rimSpec  = 0.72 + 0.45 * smoothstep(-0.3, 0.85, -dxPot * (0.5 + uTilt.x));
      vec3 menCol = mix(vec3(0.74, 0.96, 1.0), uA4, 0.30);
      cCol += mix(freshTint, menCol, 0.55) * headroom * topPlane * (0.14 + 0.20 * uPourImpact + 0.06 * uHappy);
      cCol += menCol * headroom * frontRim * rimSpec * (0.32 + 0.38 * uPourImpact + 0.12 * uHappy);
      cCol += mix(aquaCol, uA4, 0.45) * headroom * backRim * (0.10 + 0.14 * uPourImpact);

      float bubs = 0.0;
      float liqSpan = max(0.015, 0.800 - surfFront);
      for (int b = 0; b < 14; b++) {
        float fb = float(b);
        float s1 = hash(vec2(fb, 2.3));
        float s2 = hash(vec2(fb, 8.1));
        float isPourBub = step(6.0, fb);
        float bubWeight = mix(1.0, clamp(uPourImpact * 1.2 + uHappy * 0.5, 0.0, 1.0), isPourBub);
        if (bubWeight > 0.02) {
          float spd = mix(0.18, 0.46, s1) * (1.0 + uPourImpact * 1.7);
          float bLife = fract(s2 + uTime * spd);
          float bFade = smoothstep(0.0, 0.16, bLife) * smoothstep(1.0, 0.80, bLife);
          float spread = mix(0.80, 0.34 + 0.56 * bLife, isPourBub * uPourImpact);
          float bx = 0.50 + (s1 - 0.5) * 2.0 * hw * spread + sin(uTime * (2.4 + s2 * 2.0) + fb * 2.1) * 0.009;
          float startY = mix(0.798, min(0.796, surfFront + min(0.11, liqSpan)), isPourBub * 0.65);
          float by = mix(startY, surfFront + 0.004, bLife);
          float br = length(uv - vec2(bx, by));
          float bSize = mix(26000.0, 13000.0, s2);
          bubs += exp(-br * br * bSize) * bFade * bubWeight;
        }
      }
      cCol += mix(vec3(0.85, 0.98, 1.0), uA4, 0.28) * headroom * bubs * submerged * (0.45 + 0.78 * uPourImpact + 0.32 * uHappy);
    }

    if (uPour > 0.01) {
      float yPlungeBot = mix(-0.02, min(0.798, baseSurfY + 0.025), uPourHead);
      float yPlungeTop = mix(-0.02, 0.56, uPourTail);
      float inPlungeY = smoothstep(yPlungeTop - 0.02, yPlungeTop + 0.02, uv.y)
                      * smoothstep(yPlungeBot + 0.03, yPlungeBot - 0.01, uv.y);
      float sxIn = streamCenterX(uv.y);
      float distIn = abs(uv.x - sxIn);
      float coreIn = exp(-pow(distIn / 0.011, 2.0)) * inPlungeY * cavityMask;
      float streakIn = 0.62 + 0.38 * sin(uv.y * 64.0 - uTime * 30.0);
      cCol += mix(vec3(0.42, 0.92, 1.0), vec3(0.88, 0.99, 1.0), 0.45) * headroom * coreIn * streakIn * uPour * 0.44;

      if (uPourImpact > 0.01) {
        vec2 impP = (uv - vec2(0.50, surfFront + 0.005)) * vec2(1.0, 3.0);
        float impGlow = exp(-dot(impP, impP) * 300.0) * cavityMask;
        float plume = exp(-pow((uv.x - 0.50) * 22.0, 2.0))
                    * smoothstep(surfFront - 0.01, surfFront + 0.01, uv.y)
                    * smoothstep(surfFront + 0.10, surfFront + 0.015, uv.y) * cavityMask;
        float foam = 0.55 + 0.45 * sin(uv.y * 78.0 - uTime * 25.0 + uv.x * 42.0);
        cCol += mix(vec3(0.58, 0.96, 1.0), vec3(1.0), 0.32) * headroom * (impGlow * 0.44 + plume * foam * 0.28) * uPourImpact;
      }
    }
  }

  // Тёплый румянец в «Нежится»
  if (uPet > 0.01 && alpha > 0.01) {
    float cL = exp(-dot((uv - vec2(0.398, 0.628)) * 18.0, (uv - vec2(0.398, 0.628)) * 18.0));
    float cR = exp(-dot((uv - vec2(0.602, 0.628)) * 18.0, (uv - vec2(0.602, 0.628)) * 18.0));
    float purrGlow = 0.55 + 0.45 * cos(uPetPhase * 2.0);
    cCol += mix(vec3(1.0, 0.52, 0.58), uA3, 0.35) * (cL + cR) * uPet * purrGlow * 0.18 * alpha;
  }

  // Живой контровой свет + лёгкий голографический рефлекс фольги по краям горшка
  vec3 Lrim = normalize(vec3(uTilt.x * 1.25 - 0.35, -uTilt.y * 0.95 + 0.25, 0.45));
  float rimDir = smoothstep(-0.2, 0.95, dot(N, Lrim));
  vec3 rimTint = mix(uA2, uA3, smoothstep(0.85, 0.22, uv.y));
  vec3 holoRefl = 0.5 + 0.5 * cos(6.2832 * (fres * 0.85 + dot(uTilt, vec2(0.6, 0.4)) + vec3(0.02, 0.35, 0.68)));
  rimTint = mix(rimTint, mix(uA4, holoRefl, 0.45), smoothstep(0.45, 0.95, fres));
  cCol += rimTint * fres * (0.14 + 0.30 * rimDir + 0.14 * uPulse + 0.14 * uMotionGlow + 0.18 * uEpic) * alpha * (1.0 - uThirst * 0.48);

  // Стеклянный блик и роса на листьях, скользящие при наклоне
  vec3 Lspec = normalize(vec3(-0.42 - uTilt.x * 1.05, 0.55 + uTilt.y * 0.85, 0.92));
  float potZone = smoothstep(0.46, 0.56, uv.y);
  float leafZone = smoothstep(0.52, 0.40, uv.y);
  float glassSheen = pow(max(0.0, dot(N, normalize(Lspec + V))), 24.0) * alpha * potZone;
  float leafDew    = pow(max(0.0, dot(N, normalize(Lspec + V))), 16.0) * alpha * leafZone;
  cCol += mix(vec3(1.0), holoRefl, 0.25) * glassSheen * (0.16 + 0.16 * uPour);
  cCol += mix(vec3(0.75, 0.98, 1.0), uA4, 0.30) * leafDew * (0.20 * uPour + 0.10 * uHappy);

  if (uPulse > 0.05 && uv.y < 0.56) {
    float wPhase = mix(fract(uTime * 0.36), fract(uPetPhase / 6.2831853), uPet);
    float wFade = smoothstep(0.0, 0.22, wPhase) * smoothstep(1.0, 0.74, wPhase);
    float waveY = mix(0.54, 0.12, wPhase);
    float wave = exp(-pow((uv.y - waveY) * 8.5, 2.0)) * smoothstep(0.55, 0.45, uv.y) * alpha * wFade;
    cCol += mix(uA3, uA4, 0.60) * wave * (uPulse * 0.18 + uPour * 0.20);
  }

  vec3 finalCol = mix(bg, cCol, alpha);

  // ── ПЕРЕДНИЙ ПЛАН ПАРАЛЛАКСА: ПАРЯЩИЕ ИСКРЫ И ПЫЛИНКИ СВЕТА ──
  float moteLayer = 0.0;
  vec3 moteTint = mix(uA3, uA4, 0.60);
  for (int i = 0; i < 14; i++) {
    float fi = float(i);
    float s1 = hash(vec2(fi, 1.7));
    float s2 = hash(vec2(fi, 5.3));
    float layerZ = 0.45 + s1 * 1.15;
    float cyc = fract(s2 + uTime * (0.036 + s1 * 0.034));
    float mx = 0.10 + 0.80 * fract(s1 * 3.7 + sin(uTime * 0.5 + fi) * 0.04) - uTilt.x * 0.072 * layerZ;
    float my = 0.12 + cyc * 0.78 + uTilt.y * 0.054 * layerZ;
    vec2 mp = (wUv - vec2(mx, my)) * vec2(1.088, 1.0);
    float r = length(mp);
    float tw = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (2.0 + s2 * 2.6) + fi * 4.0));
    float fade = smoothstep(0.0, 0.18, cyc) * smoothstep(1.0, 0.78, cyc);
    float dotG = exp(-r * r * mix(15000.0, 6200.0, s1));
    float star = 0.0;
    if (s2 > 0.55) {
      float ax = abs(mp.x), ay = abs(mp.y);
      star = (exp(-(ax * 180.0 + ay * 40.0)) + exp(-(ay * 180.0 + ax * 40.0))) * exp(-r * 52.0) * (0.42 + 0.88 * uHappy + 0.48 * uEpic);
    }
    moteLayer += (dotG * 0.78 + star) * fade * tw * (0.30 + 0.52 * uHappy + 0.38 * uPour + 0.38 * uEpic) * (1.0 - uThirst * 0.72);
  }
  finalCol += mix(moteTint, vec3(1.0), 0.38) * moteLayer;

  // ── ХРУСТАЛЬНАЯ СТРУЯ ПОЛИВА, БРЫЗГИ И КОЛЬЦО ВСПЛЕСКА ──
  if (uPour > 0.01) {
    vec2 pUv = artBase - uTilt * vec2(0.018, -0.014) * uParallax;
    float yTop = mix(-0.04, 0.55, uPourTail);
    float yBot = mix(-0.02, 0.528, uPourHead);
    float ySeg = smoothstep(yTop - 0.025, yTop + 0.025, pUv.y)
               * smoothstep(yBot + 0.022, yBot - 0.015, pUv.y);

    if (ySeg > 0.001) {
      float sx = streamCenterX(pUv.y);
      float sdx = pUv.x - sx;
      float dist = abs(sdx);
      float pinch = 1.0 + 0.18 * sin(pUv.y * 36.0 - uTime * 24.0) + 0.09 * cos(pUv.y * 62.0 - uTime * 35.0);
      float taper = mix(0.0175, 0.0102, smoothstep(-0.02, 0.53, pUv.y));
      float thick = taper * pinch * (0.58 + 0.42 * uPour);

      float body = smoothstep(thick * 1.08, thick * 0.24, dist) * ySeg;
      float fresEdge = exp(-pow((dist - thick * 0.58) / (thick * 0.28), 2.0)) * ySeg;
      float glintThread = exp(-pow((sdx + thick * 0.28) / (thick * 0.22), 2.0)) * ySeg;
      float ripple = 0.50 + 0.50 * sin(pUv.y * 58.0 - uTime * 28.0) * cos(pUv.y * 27.0 - uTime * 19.0);
      float aura = exp(-pow(dist / (thick * 2.6), 2.0)) * ySeg;

      float leafFilter = 1.0 - 0.20 * smoothstep(0.22, 0.42, pUv.y) * smoothstep(0.50, 0.42, pUv.y) * alpha;
      vec3 waterTint = mix(vec3(0.30, 0.86, 1.0), mix(uA3, uA4, 0.55), 0.20);
      finalCol = mix(finalCol, finalCol * vec3(0.72, 0.90, 1.0) + waterTint * 0.34, body * 0.78 * uPour * leafFilter);
      finalCol += waterTint * (aura * 0.20 + fresEdge * (0.36 + 0.28 * ripple)) * uPour * leafFilter;
      finalCol += mix(vec3(0.94, 0.99, 1.0), uA4, 0.18) * glintThread * (0.42 + 0.48 * ripple) * uPour * leafFilter;
    }

    float splashes = 0.0;
    for (int i = 0; i < 18; i++) {
      float fi = float(i);
      float s1 = hash(vec2(fi + 19.0, 3.1));
      float s2 = hash(vec2(fi + 41.0, 7.9));
      float isRim = step(8.0, fi);
      float activeMask = isRim > 0.5 ? uPourImpact : smoothstep(0.32, 0.65, uPourHead) * (1.0 - uPourTail);
      if (activeMask > 0.02) {
        float cyc = fract(s1 + uTime * (1.42 + s2 * 0.68));
        float fade = smoothstep(0.0, 0.10, cyc) * smoothstep(1.0, 0.72, cyc);
        vec2 origin = isRim > 0.5
          ? vec2(0.50 + (s2 - 0.5) * 0.06, 0.515)
          : vec2(streamCenterX(0.26 + s1 * 0.18) + (s2 - 0.5) * 0.04, 0.26 + s1 * 0.18);
        float vx = (s2 - 0.5) * (isRim > 0.5 ? 0.22 : 0.28);
        float vy = -(isRim > 0.5 ? 0.10 + s1 * 0.07 : 0.06 + s1 * 0.06);
        vec2 pos = origin + vec2(vx * cyc, vy * cyc + 0.25 * cyc * cyc);
        vec2 dp = (pUv - pos) * vec2(1.15, 0.85);
        float r2 = dot(dp, dp);
        splashes += exp(-r2 * mix(22000.0, 12000.0, s1)) * fade * activeMask;
      }
    }
    finalCol += mix(vec3(0.58, 0.96, 1.0), vec3(1.0), 0.28) * splashes * (0.82 + 0.42 * uPourImpact);

    if (uPourImpact > 0.01) {
      vec2 rimP = (pUv - vec2(0.50, 0.516)) * vec2(1.0, 3.2);
      float rRim = length(rimP);
      float ringPhase = fract(uTime * 2.7);
      float ring = exp(-pow((rRim - mix(0.010, 0.074, ringPhase)) * 80.0, 2.0))
                 * smoothstep(0.0, 0.15, ringPhase) * smoothstep(1.0, 0.38, ringPhase);
      float mist = exp(-rRim * rRim * 380.0);
      finalCol += mix(vec3(0.55, 0.95, 1.0), uA4, 0.30) * (ring * 0.44 + mist * 0.20) * uPourImpact;
    }
  }

  // ── ПРОЗРАЧНЫЙ ГОЛОГРАФИЧЕСКИЙ ПЕРЕЛИВ И БЛИК ПОВЕРХ СТЕКЛА ОКНА ──
  float sweepCoord = wUv.x * 0.85 - wUv.y * 0.52 + uTilt.x * 0.72 + uTilt.y * 0.36;
  float holoBand = exp(-pow(fract(sweepCoord * 0.75 + 0.5) - 0.5, 2.0) * 34.0);
  vec3 prismSweep = 0.5 + 0.5 * cos(6.2832 * (sweepCoord * 1.45 + vec3(0.02, 0.35, 0.68)));
  float tiltEnergy = clamp(length(uTilt) * 0.95 + 0.22, 0.22, 1.0);
  finalCol += prismSweep * holoBand * (0.09 + 0.14 * tiltEnergy + 0.08 * uEpic) * (1.0 - alpha * 0.45);

  // Мягкое сглаживание внутренней фаски окна (убирает ступеньки на границе окна и фольги)
  vec2 lip = normalize((at - win.xy) / win.zw + 1e-4);
  vec3 lipCol = mix(vec3(0.14, 0.10, 0.30), vec3(1.0), smoothstep(-0.75, 0.85, -dot(lip, lamp)));
  finalCol = mix(finalCol, lipCol, smoothstep(-1.4, 0.0, hole) * 0.85);

  // Вспышка эволюции
  finalCol = mix(finalCol, mix(uA4, vec3(1.0), 0.72), clamp(uFlash, 0.0, 0.85));

  gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
}`;

function makeSpring(k, d, init = 0) {
  return {
    p: init, v: 0,
    reset(val = 0) { this.p = val; this.v = 0; return val; },
    step(target, dt) {
      if (dt <= 0) { this.p = target; this.v = 0; return this.p; }
      const n = 3, h = dt / n;
      for (let i = 0; i < n; i++) {
        this.v += ((target - this.p) * k - this.v * d) * h;
        this.p += this.v * h;
      }
      return this.p;
    },
  };
}

function makeProgram(gl, vsSrc, fsSrc) {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, vsSrc); gl.compileShader(vs);
  if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) { console.warn('plant25d VS', gl.getShaderInfoLog(vs)); return null; }
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fs, fsSrc); gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) { console.warn('plant25d FS', gl.getShaderInfoLog(fs)); return null; }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  const u = {};
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(prog, i); u[info.name] = gl.getUniformLocation(prog, info.name); }
  return { prog, u, aPos: gl.getAttribLocation(prog, 'aPos') };
}

function createSolidTex(gl, r, g, b, a) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([r, g, b, a]));
  return tex;
}

function loadTexture(gl, url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (gl.isContextLost()) { reject(new Error('context lost')); return; }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      resolve(tex);
    };
    img.onerror = () => reject(new Error('load failed: ' + url));
    img.src = url;
  });
}

let engine;

function create25D() {
  const canvas = document.createElement('canvas');
  canvas.className = 'plfilm';

  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  if (!gl) return null;
  // Наш 2.5D-шейдер — всего один прямоугольник из 2 треугольников, поэтому работает даже на software WebGL (просто в 1× DPR).
  const isSoft = softwareGL(gl);
  const dense = isSoft ? 1.0 : Math.min(2.5, Math.max(2, devicePixelRatio || 1));
  canvas.width = Math.round(WIDTH * dense);
  canvas.height = Math.round(HEIGHT * dense);

  let shader, quad, blankCol, blankDepth, blankFlow;
  const packs = new Map();

  function prepare() {
    shader = makeProgram(gl, VS, FS);
    if (!shader) return false;
    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    blankCol = createSolidTex(gl, 0, 0, 0, 0);
    blankDepth = createSolidTex(gl, 128, 128, 128, 255);
    blankFlow = createSolidTex(gl, 128, 128, 128, 255);
    packs.clear();
    return true;
  }
  if (!prepare()) return null;

  let currentLook = null;
  let activeSpecies = '';
  let activePack = null;
  let loadSeq = 0;
  let sceneStyle = readSceneStyle('');
  let paletteAt = 0;

  let clock = 0, slow = 0.02, thin = 1;
  let poseX = 0, poseY = 0, poseSpin = 0;
  let rafId = 0, rafPrev = 0;

  // По правилу Flow (DECISIONS 26.11): системное «уменьшить движение» Windows не выключает анимации Glow —
  // движение отключает только переключатель «Меньше движения» (#phone.calm) внутри самого Flow.
  const isStill = () => document.hidden || !!document.querySelector('#phone.calm');

  const st = {
    spline: ['chill'],
    splinePos: 0,
    splineDur: 0.62,
    splineElapsed: 0.62,
    kineticKind: 'none',
    petPhase: 0,
    petBoost: 0,
    petBoostDur: 1.45,
    hopTimer: 0,
    reactKind: '',
    reactTimer: 0,
    reactDur: 0.8,
    nextBlink: 1.8,
    blinkPhase: 0,
    nextIdleAct: 2.2,
    idleLook: [0, 0],
    idleSigh: 0,
    idleSighDur: 1.2,
    waterLevel: 0.62,
    scene: null,
  };

  const sp = {
    tiltX: makeSpring(42, 10.2), tiltY: makeSpring(42, 10.2),
    lookX: makeSpring(24, 6.8), lookY: makeSpring(24, 6.8),
    hop: makeSpring(145, 11.2), squash: makeSpring(135, 10.2),
    rock: makeSpring(28, 6.6),
    armWave: makeSpring(56, 7.4),
    leafLagX: makeSpring(34, 4.2), leafLagY: makeSpring(34, 4.2),
    slosh: makeSpring(30, 3.5),
    happy: makeSpring(16, 7.0),
    pour: makeSpring(24, 7.6),
    pourImpact: makeSpring(20, 7.0),
    thirst: makeSpring(14, 6.8),
    sleep: makeSpring(14, 6.8),
    pet: makeSpring(16, 7.2),
    pulse: makeSpring(16, 6.8),
    water: makeSpring(22, 8.0, 0.62),
    epic: makeSpring(12, 6.4),
  };

  function currentKey() {
    const idx = Math.round(clamp(st.splinePos, 0, st.spline.length - 1));
    return st.spline[idx] || 'chill';
  }

  function transitionTo(targetKey, instant = false) {
    if (!ALL_KEYS.includes(targetKey)) targetKey = 'chill';
    const from = currentKey();
    if (instant || from === targetKey) {
      if (instant) {
        st.spline = [targetKey];
        st.splinePos = 0;
        st.splineElapsed = st.splineDur;
        st.kineticKind = 'none';
      } else if (targetKey === 'pet') {
        st.petBoost = st.petBoostDur;
      }
      return;
    }
    if (targetKey === 'pet') st.petPhase = 0;
    st.spline = [from, targetKey];
    st.splinePos = 0;
    st.splineElapsed = 0;
    st.splineDur = (targetKey === 'sleep' || targetKey === 'thirst') ? 0.72 : 0.60;
    st.kineticKind = targetKey === 'joy' ? 'hop'
      : targetKey === 'sleep' ? 'sigh'
      : targetKey === 'pet' ? 'nuzzle'
      : targetKey === 'thirst' ? 'droop'
      : 'perk';
  }

  function ensurePack(speciesId) {
    const spKey = species25D(speciesId);
    if (packs.has(spKey)) {
      const existing = packs.get(spKey);
      if (existing.ready) activePack = existing;
      return;
    }
    const base = `${ASSET_ROOT}${spKey}`;
    const entry = { id: spKey, ready: false, colorMap: {}, depthMap: {}, flowLookup: new Map(), defaultFlow: blankFlow };
    packs.set(spKey, entry);
    const seq = ++loadSeq;
    Promise.all([
      Promise.all(ALL_KEYS.map(k => loadTexture(gl, `${base}/state-${k}.webp`))),
      Promise.all(ALL_KEYS.map(k => loadTexture(gl, `${base}/depth-${k}.png`))),
      Promise.all(ALL_PAIRS.map(([a, b]) => loadTexture(gl, `${base}/flow-${a}-${b}.png`))),
    ]).then(([colors, depths, flows]) => {
      ALL_KEYS.forEach((k, i) => { entry.colorMap[k] = colors[i]; entry.depthMap[k] = depths[i]; });
      ALL_PAIRS.forEach(([a, b], i) => {
        entry.flowLookup.set(`${a}:${b}`, { tex: flows[i], swap: 0.0 });
        entry.flowLookup.set(`${b}:${a}`, { tex: flows[i], swap: 1.0 });
      });
      entry.defaultFlow = flows[0] || blankFlow;
      entry.ready = true;
      if (species25D(currentLook?.plant?.species) === spKey && seq <= loadSeq) {
        activePack = entry;
        stepAndDraw(poseX, poseY, poseSpin, 0, false);
        startLoop();
      }
    }).catch(() => { packs.delete(spKey); });
  }

  function wear(next, keep) {
    const prevId = currentLook?.id;
    currentLook = next;
    sceneStyle = readSceneStyle(next.plant?.scene);
    paletteAt = performance.now();

    const spKey = species25D(next.plant?.species);
    const switchedPlant = !keep || prevId !== next.id || activeSpecies !== spKey;
    if (activeSpecies !== spKey) {
      activeSpecies = spKey;
      activePack = packs.get(spKey)?.ready ? packs.get(spKey) : null;
      ensurePack(spKey);
    }

    if (!keep) st.scene = null;
    const targetKey = stateKeyFor(next.mood, next.droop, next.wilt, next.level);
    st.waterLevel = clamp(next.level ?? STATE_WATER[targetKey], 0, 1);

    const still = isStill();
    if (!st.scene) {
      transitionTo(targetKey, switchedPlant || still);
      if (switchedPlant || still) {
        sp.water.reset(st.waterLevel);
        sp.pet.reset(targetKey === 'pet' ? 1 : 0);
        sp.thirst.reset(targetKey === 'thirst' ? 1 : 0);
        sp.sleep.reset(targetKey === 'sleep' ? 1 : 0);
        sp.happy.reset(targetKey === 'joy' || targetKey === 'pet' ? 1 : 0);
        sp.epic.reset(epicOf(next.plant?.stage || 1));
      }
    }
  }

  function stepAndDraw(x, y, spin, dt, animate) {
    if (!currentLook || gl.isContextLost()) return;
    if (animate) clock += dt;
    const t = clock;

    if (performance.now() - paletteAt > 300) {
      sceneStyle = readSceneStyle(currentLook.plant?.scene);
      paletteAt = performance.now();
    }

    if (st.hopTimer > 0) st.hopTimer = Math.max(0, st.hopTimer - dt);
    if (st.reactTimer > 0) st.reactTimer = Math.max(0, st.reactTimer - dt);
    if (st.idleSigh > 0) st.idleSigh = Math.max(0, st.idleSigh - dt);
    if (st.petBoost > 0) st.petBoost = Math.max(0, st.petBoost - dt);

    let pourFlowGoal = 0, pourHead = 0, pourTail = 0, pourImpactGoal = 0;
    let sceneWater = null, flash = 0, sceneHop = 0, sceneSquash = 0, sceneRock = 0, sceneArm = 0;
    let sceneLook = null;

    // ── ХОРЕОГРАФИЯ СЦЕН: ПОЛИВ, УДЕРЖАНИЕ ПОЛИВА, ЭВОЛЮЦИЯ ──
    const sc = st.scene;
    if (sc && animate) {
      sc.elapsed += dt;
      if (sc.kind === 'water') {
        const p = clamp(sc.elapsed / sc.dur, 0, 1);
        pourHead = easeInOutCubic(clamp(p / 0.14, 0, 1));
        pourTail = easeInOutCubic(clamp((p - 0.72) / 0.14, 0, 1));
        pourFlowGoal = clamp(p / 0.08, 0, 1) * (1.0 - clamp((p - 0.72) / 0.14, 0, 1));
        pourImpactGoal = clamp((p - 0.11) / 0.06, 0, 1) * (1.0 - clamp((p - 0.74) / 0.12, 0, 1));
        const fx = clamp((p - 0.12) / 0.66, 0, 1);
        const fillT = lerp(fx, 0.5 - 0.5 * Math.cos(fx * Math.PI), 0.42);
        sceneWater = lerp(sc.startWater, 0.98, fillT);

        if (sc.stage < 1) { sc.stage = 1; sc.tell('come'); }
        if (sc.stage < 2 && p >= 0.13) { sc.stage = 2; sc.tell('drink'); }
        if (sc.stage < 3 && p >= 0.78) { sc.stage = 3; sc.tell('joy'); }

        sceneLook = p < 0.76 ? [0.22 + Math.sin(t * 3.4) * 0.12, -0.60] : [0, -0.15];
        if (p < 0.15) {
          const e = Math.sin((p / 0.15) * Math.PI);
          sceneSquash += e * 0.038;
          sceneRock -= 0.030 * e;
        } else if (p < 0.76) {
          const env = Math.sin(clamp((p - 0.14) / 0.62, 0, 1) * Math.PI);
          sceneHop += Math.abs(Math.sin(t * 5.2)) * 0.018 * env;
          sceneSquash += Math.sin(t * 10.4) * 0.022 * env;
          sceneRock += Math.sin(t * 2.6) * 0.034 * env;
          sceneArm += Math.sin(t * 7.8) * 0.16 * env;
        } else {
          const c = clamp((p - 0.76) / 0.24, 0, 1);
          if (c < 0.22) sceneSquash -= Math.sin((c / 0.22) * Math.PI) * 0.072;
          else if (c < 0.78) {
            const j = Math.sin(((c - 0.22) / 0.56) * Math.PI);
            sceneHop += j * 0.056; sceneSquash += j * 0.058; sceneArm += j * 0.25;
          } else sceneSquash -= Math.sin(((c - 0.78) / 0.22) * Math.PI) * 0.030;
        }

        if (p >= 1.0) {
          const tell = sc.tell;
          st.scene = null;
          st.spline = ['joy'];
          st.splinePos = 0;
          st.splineElapsed = st.splineDur;
          tell('end');
        }
      } else if (sc.kind === 'hold') {
        const et = sc.elapsed;
        if (sc.stage < 1) { sc.stage = 1; sc.tell('come'); }
        if (sc.held) {
          pourHead = easeInOutCubic(clamp(et / 0.34, 0, 1));
          pourTail = 0;
          pourFlowGoal = clamp(et / 0.18, 0, 1);
          pourImpactGoal = clamp((et - 0.24) / 0.14, 0, 1);
          if (sc.stage < 2 && et >= 0.34) { sc.stage = 2; sc.tell('drink'); }
          sceneWater = sc.holdWater;
          sceneLook = [0.22 + Math.sin(t * 3.0) * 0.12, -0.58];
          sceneHop += Math.abs(Math.sin(t * 5.0)) * 0.016 * pourImpactGoal;
          sceneSquash += Math.sin(t * 10.0) * 0.020 * pourImpactGoal;
          sceneRock += Math.sin(t * 2.5) * 0.028 * pourImpactGoal;
          sceneArm += Math.sin(t * 7.6) * 0.15 * pourImpactGoal;
        } else {
          const after = et - sc.releasedAt;
          pourHead = 1;
          pourTail = easeInOutCubic(clamp(after / 0.36, 0, 1));
          pourFlowGoal = 1.0 - pourTail;
          pourImpactGoal = 1.0 - clamp(after / 0.30, 0, 1);
          sceneWater = sc.holdWater;
          if (sc.stage < 3 && after >= 0.32) {
            sc.stage = 3;
            transitionTo('joy');
            sc.tell('joy');
          }
          if (after >= 0.32 && after < 1.05) {
            const j = Math.sin(clamp((after - 0.32) / 0.65, 0, 1) * Math.PI);
            sceneHop += j * 0.048; sceneSquash += j * 0.046; sceneArm += j * 0.20;
          }
          if (after >= 1.10) {
            const tell = sc.tell;
            st.scene = null;
            tell('end');
          }
        }
      } else if (sc.kind === 'evolve') {
        const et = sc.elapsed;
        if (sc.stage < 1) { sc.stage = 1; sc.tell('come'); }
        if (et < 1.45) {
          const k = clamp(et / 1.45, 0, 1);
          sceneLook = [0, -0.44 * k];
          sceneRock += Math.sin(t * 24.0) * 0.030 * k;
          sceneSquash += (-0.048 * k + Math.sin(t * 18.0) * 0.014 * k);
          flash = easeInOutCubic(clamp((et - 0.85) / 0.60, 0, 1)) * 0.80;
        } else {
          if (sc.stage < 2) {
            sc.stage = 2;
            transitionTo('joy');
            sc.tell('change');
          }
          const after = et - 1.45;
          flash = (1.0 - easeInOutCubic(clamp(after / 0.70, 0, 1))) * 0.80;
          const j = Math.sin(clamp(after / 0.75, 0, 1) * Math.PI);
          sceneHop += j * 0.060;
          sceneSquash += j * 0.062;
          sceneArm += j * 0.28;
          if (after >= 1.45) {
            const tell = sc.tell;
            st.scene = null;
            tell('end');
          }
        }
      }
    }

    // Сплайн состояний
    let texA, texB, localMix, transProg = 1.0;
    const segs = st.spline.length - 1;
    if (segs <= 0) {
      texA = texB = st.spline[0] || 'chill';
      localMix = 0;
    } else if (st.scene?.kind === 'water') {
      const mp = clamp((st.scene.elapsed / st.scene.dur - 0.06) / 0.78, 0, 1);
      st.splinePos = easeInOutCubic(mp) * segs;
      const idx = Math.min(segs - 1, Math.floor(st.splinePos));
      texA = st.spline[idx]; texB = st.spline[idx + 1]; localMix = st.splinePos - idx;
    } else {
      if (animate) st.splineElapsed = Math.min(st.splineDur, st.splineElapsed + dt);
      else st.splineElapsed = st.splineDur;
      transProg = st.splineElapsed / Math.max(0.05, st.splineDur);
      st.splinePos = easeInOutCubic(transProg) * segs;
      const idx = Math.min(segs - 1, Math.floor(st.splinePos));
      texA = st.spline[idx]; texB = st.spline[idx + 1]; localMix = st.splinePos - idx;
    }

    const domKey = localMix > 0.5 ? texB : texA;
    const curWater = sceneWater !== null ? sceneWater : st.waterLevel;
    const isSleep = domKey === 'sleep';
    const isThirst = domKey === 'thirst';
    const isPet = domKey === 'pet' && !st.scene;
    const isJoy = domKey === 'joy';
    const pouring = pourFlowGoal > 0.01;

    // ── БЕСШОВНЫЙ ГАРМОНИЧЕСКИЙ ЦИКЛ «НЕЖИТСЯ» ──
    const petBlend = sp.pet.step(isPet ? 1 : 0, dt);
    if (animate && petBlend > 0.005) st.petPhase += dt * 2.15;
    const petBoostWave = st.petBoost > 0 ? Math.sin((1 - st.petBoost / st.petBoostDur) * Math.PI) : 0;

    // Автономные живые повадки и моргание
    let blink = 0;
    if (animate) {
      st.nextBlink -= dt;
      if (st.nextBlink <= 0 && st.blinkPhase <= 0) {
        st.blinkPhase = 1;
        st.nextBlink = Math.random() < 0.30 ? 0.22 : (1.8 + Math.random() * 2.6);
      }
      if (st.blinkPhase > 0) st.blinkPhase = Math.max(0, st.blinkPhase - dt * 5.6);
      blink = st.blinkPhase > 0 ? Math.sin(st.blinkPhase * Math.PI) : 0;

      if (!isPet && !st.scene) {
        st.nextIdleAct -= dt;
        if (st.nextIdleAct <= 0) {
          st.nextIdleAct = 2.0 + Math.random() * 2.4;
          if (isSleep) { st.idleLook = [0, 0.24]; st.idleSighDur = 1.3; st.idleSigh = 1.3; }
          else if (isThirst) { st.idleLook = [(Math.random() - 0.5) * 0.45, 0.38]; st.idleSighDur = 1.1; st.idleSigh = 1.1; }
          else {
            const r = Math.random();
            if (r < 0.30) st.idleLook = [0, 0];
            else if (r < 0.72) st.idleLook = [(Math.random() > 0.5 ? 1 : -1) * (0.48 + Math.random() * 0.44), (Math.random() - 0.5) * 0.34];
            else { st.idleLook = [0, -0.46]; st.idleSighDur = 0.95; st.idleSigh = 0.95; }
          }
        }
      } else st.idleSigh = 0;
    }

    const pPhase = st.petPhase;
    const petAmp = 1.0 + petBoostWave * 0.44;
    const led = clamp(Math.hypot(x, y) - 0.22, 0, 1);
    let lookGoalX = lerp(st.idleLook[0], x * 0.96, led);
    let lookGoalY = lerp(st.idleLook[1], y * 0.78, led);
    if (sceneLook) {
      lookGoalX = sceneLook[0]; lookGoalY = sceneLook[1];
    } else if (petBlend > 0.01 && led < 0.25) {
      lookGoalX = lerp(lookGoalX, Math.sin(pPhase - 0.35) * 0.50 * petAmp, petBlend);
      lookGoalY = lerp(lookGoalY, (-0.12 + Math.cos(pPhase * 2.0) * 0.16) * petAmp, petBlend);
    }

    const sighWave = st.idleSigh > 0 ? Math.sin((1 - st.idleSigh / Math.max(0.1, st.idleSighDur)) * Math.PI) * 0.032 : 0;
    let hopGoal = sceneHop;
    let squashGoal = sighWave + sceneSquash;
    let rockGoal = (animate ? Math.sin(t * 0.85) * 0.026 : 0) + sceneRock;
    let armWaveGoal = sceneArm;

    if (!st.scene) {
      if (petBlend > 0.01) {
        rockGoal = lerp(rockGoal, Math.sin(pPhase) * 0.052 * petAmp, petBlend);
        squashGoal = lerp(squashGoal, (-0.020 + Math.cos(pPhase * 2.0) * 0.018 - petBoostWave * 0.026) * petAmp, petBlend);
        armWaveGoal = Math.sin(pPhase * 2.0) * 0.024 * petBlend;
      } else if (isJoy) {
        rockGoal = Math.sin(t * 2.3) * 0.036;
        squashGoal += Math.sin(t * 4.6) * 0.022;
        hopGoal += Math.max(0, Math.sin(t * 2.3)) * 0.012;
        armWaveGoal = Math.sin(t * 4.6) * 0.14;
      } else if (isThirst) {
        rockGoal = 0.024 + Math.sin(t * 0.6) * 0.012;
        squashGoal -= 0.022;
      } else if (isSleep) {
        rockGoal = 0.028 + Math.sin(t * 0.95) * 0.015;
      }
    }

    let motionGlow = 0;
    if (transProg < 1.0 && !st.scene) {
      const k = transProg;
      motionGlow = Math.sin(k * Math.PI);
      if (st.kineticKind === 'hop') {
        if (k < 0.24) squashGoal -= Math.sin((k / 0.24) * Math.PI) * 0.068;
        else if (k < 0.78) {
          const j = Math.sin(((k - 0.24) / 0.54) * Math.PI);
          hopGoal += j * 0.048; squashGoal += j * 0.050; armWaveGoal += j * 0.20;
        } else squashGoal -= Math.sin(((k - 0.78) / 0.22) * Math.PI) * 0.032;
      } else if (st.kineticKind === 'sigh') {
        const arc = Math.sin(k * Math.PI);
        squashGoal += (k < 0.42 ? 0.038 : -0.028) * arc;
        rockGoal += 0.046 * arc;
      } else if (st.kineticKind === 'nuzzle') {
        squashGoal -= Math.sin(k * Math.PI) * 0.034;
      } else if (st.kineticKind === 'droop') {
        squashGoal -= Math.sin(k * Math.PI) * 0.048;
        rockGoal += Math.sin(k * Math.PI) * 0.034;
      } else {
        const arc = Math.sin(k * Math.PI);
        hopGoal += arc * 0.022; squashGoal += arc * 0.032; rockGoal -= Math.sin(k * Math.PI * 2) * 0.036;
      }
    }

    if (st.hopTimer > 0) {
      const k = 1 - st.hopTimer / 0.68;
      const arc = Math.sin(clamp((k - 0.10) / 0.56, 0, 1) * Math.PI);
      hopGoal += arc * 0.054;
      squashGoal += k < 0.14 ? -0.064 : arc * 0.054;
      armWaveGoal += Math.sin(k * Math.PI * 3) * 0.25;
    }

    if (st.reactTimer > 0) {
      const k = 1 - st.reactTimer / Math.max(0.1, st.reactDur);
      const env = Math.sin(k * Math.PI);
      if (st.reactKind === 'cleaned') { rockGoal += Math.sin(k * Math.PI * 6) * 0.060 * env; armWaveGoal += 0.20 * env; }
      else if (st.reactKind === 'turned') { rockGoal += Math.sin(k * Math.PI * 2) * 0.054 * env; hopGoal += 0.024 * env; }
      else if (st.reactKind === 'fed' || st.reactKind === 'check') { squashGoal += Math.sin(k * Math.PI * 4) * 0.032 * env; }
    }

    // Если карточка в покое — мягкий живой параллакс-дрейф даже без руки, при наведении — полный размах
    const autoX = animate ? Math.sin(t * 0.78) * 0.18 : 0;
    const autoY = animate ? Math.sin(t * 0.54 + 1.1) * 0.11 : 0;
    const targetTiltX = clamp(x + autoX * (1 - led), -1.15, 1.15);
    const targetTiltY = clamp(y + autoY * (1 - led), -1.0, 1.0);

    const prevRock = sp.rock.p, prevHop = sp.hop.p, prevTiltX = sp.tiltX.p;
    const tiltX = sp.tiltX.step(targetTiltX, dt);
    const tiltY = sp.tiltY.step(targetTiltY, dt);
    const lookX = sp.lookX.step(lookGoalX, dt);
    const lookY = sp.lookY.step(lookGoalY, dt);
    const hop = sp.hop.step(hopGoal, dt);
    const squash = sp.squash.step(squashGoal, dt);
    const rock = sp.rock.step(rockGoal, dt);
    const armWave = sp.armWave.step(armWaveGoal, dt);

    const stepDt = Math.max(dt, 0.008);
    const velRock = animate ? (rock - prevRock) / stepDt : 0;
    const velHop = animate ? (hop - prevHop) / stepDt : 0;
    const velTilt = animate ? (tiltX - prevTiltX) / stepDt : 0;
    const leafLagX = sp.leafLagX.step(clamp(-velRock * 1.25 - velTilt * 0.34, -1.25, 1.25), dt);
    const leafLagY = sp.leafLagY.step(clamp(-velHop * 2.4, -1.25, 1.25), dt);

    const sloshTarget = clamp(-rock * 3.4 - tiltX * 0.42 - velRock * 0.60 - velTilt * 0.22 + (animate ? Math.sin(t * 7.5) * 0.25 * pourImpactGoal : 0), -1.25, 1.25);
    const slosh = sp.slosh.step(sloshTarget, dt);

    const bFreq = isSleep ? 1.15 : isThirst ? 1.45 : 2.05;
    const calmBreath = animate ? Math.sin(t * bFreq) + 0.24 * Math.sin(t * bFreq * 2 - 0.6) : 0;
    const breath = lerp(calmBreath, animate ? Math.sin(pPhase - 0.5) * 0.95 : 0, petBlend);

    const epicGoal = epicOf(currentLook.plant?.stage || 1);
    const happy = sp.happy.step((isJoy || isPet) ? 1 : pouring ? 0.85 : 0, dt);
    const pour = sp.pour.step(pourFlowGoal, dt);
    const pourImpact = sp.pourImpact.step(pourImpactGoal, dt);
    const thirst = sp.thirst.step(isThirst ? 1 : domKey === 'parched' ? 0.45 : 0, dt);
    const sleep = sp.sleep.step(isSleep ? 1 : 0, dt);
    const pulse = sp.pulse.step((isPet || isJoy) ? (0.90 + petBoostWave * 0.35) : pouring ? 0.96 : st.scene?.kind === 'evolve' ? 1.0 : 0.12, dt);
    const water = sp.water.step(curWater, dt);
    const epic = sp.epic.step(epicGoal, dt);

    // ── РЕНДЕР В WEBGL ──
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(shader.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(shader.aPos);
    gl.vertexAttribPointer(shader.aPos, 2, gl.FLOAT, false, 0, 0);

    const u = shader.u;
    const pack = activePack;
    const readyFlag = pack?.ready ? 1.0 : 0.0;

    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pack?.colorMap[texA] || blankCol); gl.uniform1i(u.uColorA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pack?.colorMap[texB] || blankCol); gl.uniform1i(u.uColorB, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, pack?.colorMap.sleep || blankCol); gl.uniform1i(u.uSleepCol, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, pack?.depthMap[texA] || blankDepth); gl.uniform1i(u.uDepthA, 3);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, pack?.depthMap[texB] || blankDepth); gl.uniform1i(u.uDepthB, 4);

    const flowEntry = (pack?.ready && texA !== texB) ? pack.flowLookup.get(`${texA}:${texB}`) : null;
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, flowEntry ? flowEntry.tex : (pack?.defaultFlow || blankFlow)); gl.uniform1i(u.uFlow, 5);
    gl.uniform1f(u.uHasFlow, flowEntry ? 1.0 : 0.0);
    gl.uniform1f(u.uFlowSwap, flowEntry ? flowEntry.swap : 0.0);
    gl.uniform1f(u.uReady, readyFlag);

    gl.uniform1f(u.uMix, localMix);
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform2f(u.uTilt, tiltX, tiltY);
    gl.uniform2f(u.uHeadLook, lookX, lookY);
    gl.uniform2f(u.uLeafLag, leafLagX, leafLagY);
    gl.uniform3fv(u.uA1, sceneStyle.colors[0]);
    gl.uniform3fv(u.uA2, sceneStyle.colors[1]);
    gl.uniform3fv(u.uA3, sceneStyle.colors[2]);
    gl.uniform3fv(u.uA4, sceneStyle.colors[3]);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uParallax, 1.15);
    gl.uniform1f(u.uSpin, spin || 0);
    gl.uniform1f(u.uSeed, currentLook.seed ?? 0.37);
    gl.uniform1f(u.uTier, currentLook.tier ?? 2);
    gl.uniform1f(u.uSceneKind, sceneStyle.kind);
    gl.uniform1f(u.uBreath, breath);
    gl.uniform1f(u.uSway, pouring ? 1.35 : (isJoy || isPet) ? 0.72 : isSleep ? -0.45 : 0);
    gl.uniform1f(u.uHop, hop);
    gl.uniform1f(u.uSquash, squash);
    gl.uniform1f(u.uRock, rock);
    gl.uniform1f(u.uArmWave, armWave);
    gl.uniform1f(u.uBlink, blink);
    gl.uniform1f(u.uHappy, happy);
    gl.uniform1f(u.uWater, water);
    gl.uniform1f(u.uSlosh, slosh);
    gl.uniform1f(u.uPour, pour);
    gl.uniform1f(u.uPourHead, pourHead);
    gl.uniform1f(u.uPourTail, pourTail);
    gl.uniform1f(u.uPourImpact, pourImpact);
    gl.uniform1f(u.uThirst, thirst);
    gl.uniform1f(u.uSleep, sleep);
    gl.uniform1f(u.uPet, petBlend);
    gl.uniform1f(u.uPetPhase, pPhase);
    gl.uniform1f(u.uPulse, pulse);
    gl.uniform1f(u.uMotionGlow, motionGlow);
    gl.uniform1f(u.uEpic, epic);
    gl.uniform1f(u.uFlash, flash);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function tick(now) {
    rafId = 0;
    if (!canvas.isConnected || gl.isContextLost()) { rafPrev = 0; return; }
    if (isStill()) {
      rafPrev = 0;
      stepAndDraw(poseX, poseY, poseSpin, 0, false);
      return;
    }
    const dt = rafPrev ? Math.min(0.05, Math.max(0.001, (now - rafPrev) / 1000)) : 0.016;
    rafPrev = now;
    slow += (Math.min(dt, 0.075) - slow) * 0.02;
    if (!isSoft && slow > 0.055 && thin > 0.65) {
      thin = 0.65;
      canvas.width = Math.round(WIDTH * dense * thin);
      canvas.height = Math.round(HEIGHT * dense * thin);
      slow = 0.02;
    }
    stepAndDraw(poseX, poseY, poseSpin, dt, true);
    rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (rafId || !canvas.isConnected || gl.isContextLost() || isStill()) return;
    rafPrev = 0;
    rafId = requestAnimationFrame(tick);
  }

  function draw(x = 0, y = 0, spin = 0, now = 0) {
    poseX = x; poseY = y; poseSpin = spin;
    if (isStill()) {
      stepAndDraw(x, y, spin, 0, false);
    } else if (!rafId) {
      startLoop();
      if (!now) stepAndDraw(x, y, spin, 0, false);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && canvas.isConnected && !isStill()) startLoop();
  });
  const phoneEl = document.querySelector('#phone');
  if (phoneEl) {
    new MutationObserver(() => {
      if (!canvas.isConnected) return;
      if (isStill()) stepAndDraw(poseX, poseY, poseSpin, 0, false);
      else startLoop();
    }).observe(phoneEl, { attributes: true, attributeFilter: ['class'] });
  }

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); canvas.hidden = true; if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } });
  canvas.addEventListener('webglcontextrestored', () => {
    if (prepare()) {
      canvas.hidden = false;
      activePack = null;
      if (activeSpecies) ensurePack(activeSpecies);
      stepAndDraw(poseX, poseY, poseSpin, 0, false);
      startLoop();
    }
  });

  return {
    canvas,
    draw,
    wear,
    startLoop,
    get busy() { return !!(canvas.isConnected && !isStill() && !gl.isContextLost()); },
    get staging() { return !!st.scene; },
    get look() { return currentLook; },
    water(tell, held = false) {
      if (st.scene) return;
      const from = currentKey();
      const startW = clamp(sp.water.p, 0.04, 0.80);
      if (held) {
        st.scene = { kind: 'hold', elapsed: 0, startWater: startW, holdWater: startW, held: true, releasedAt: 0, stage: 0, tell };
        transitionTo('drinking');
      } else {
        st.scene = { kind: 'water', elapsed: 0, dur: from === 'thirst' ? 3.55 : 3.05, startWater: startW, stage: 0, tell };
        st.spline = from === 'thirst' ? ['thirst', 'parched', 'drinking', 'joy']
          : from === 'parched' ? ['parched', 'drinking', 'joy']
          : from === 'joy' ? ['joy', 'drinking', 'joy']
          : [from, 'drinking', 'joy'];
        st.splinePos = 0;
        st.splineElapsed = 0;
        st.kineticKind = 'none';
      }
      startLoop();
    },
    release() {
      if (st.scene?.kind !== 'hold' || !st.scene.held) return;
      st.scene.held = false;
      st.scene.releasedAt = st.scene.elapsed;
    },
    pour(value) {
      const v = clamp(value, 0, 1);
      st.waterLevel = v;
      if (st.scene?.kind === 'hold') st.scene.holdWater = v;
    },
    evolve(tell) {
      if (st.scene) return;
      st.scene = { kind: 'evolve', elapsed: 0, stage: 0, tell };
      startLoop();
    },
    pet(kind) {
      if (kind === 'pet') {
        transitionTo('pet');
        st.petBoost = st.petBoostDur;
      } else if (kind === 'tap') {
        st.hopTimer = 0.68;
        st.blinkPhase = 0.9;
      } else {
        st.reactKind = kind || 'check';
        st.reactDur = 1.25;
        st.reactTimer = 1.25;
        st.hopTimer = 0.45;
      }
      startLoop();
    },
    stop() {
      st.scene = null;
      st.hopTimer = 0;
      st.reactTimer = 0;
    },
  };
}

const ready = () => (engine ??= create25D() || false);

export const works25D = () => !!ready();
export const staging25D = () => !!engine?.staging;
export const water25D = tell => { if (engine?.busy) engine.water(tell, false); else { tell('drink'); tell('end'); } };
export const hold25D = tell => { if (engine?.busy) { engine.water(tell, true); return true; } return false; };
export const release25D = () => engine && engine.release();
export const pour25D = value => engine && engine.pour(value);
export const evolve25D = (tell) => { if (engine?.busy) engine.evolve(tell); else { tell('change'); tell('end'); } };
export const pet25D = kind => engine && engine.pet(kind);
export const stop25D = () => engine && engine.stop();

export function mount25D(place, look) {
  if (!ready()) return () => {};
  const same = engine.look?.id === look.id && engine.look.frame === look.frame;
  engine.wear(look, same);
  if (engine.canvas.parentNode !== place) place.replaceChildren(engine.canvas);
  if (!same || !engine.busy) engine.draw(0, 0, 0, 0);
  engine.startLoop();
  return engine.draw;
}
