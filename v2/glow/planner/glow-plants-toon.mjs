import { grown } from './glow-plants-growth.mjs';

// Рисованный вариант растений: крупные листья из двух половин, круглый горшок, блестящие глаза.
// Из этого же рисунка glow-plant-toon.mjs собирает объёмную модель для карточки.
// Вид карточки хранится в поле материала горшка: smoke — «Живой», glasssmoke — «Стекло», toonsmoke — «Рисунок».
// Так горшок помнит свой материал при смене вида, а сервер менять не нужно.
export const isToon = matter => /^toon/.test(matter || '');
export const isLive = matter => !/^(toon|glass)/.test(matter || '');
export const potOf = matter => (matter || '').replace(/^(toon|glass)/, '') || 'smoke';
export const toonMatter = matter => 'toon' + potOf(matter);
export const glassMatter = matter => 'glass' + potOf(matter);

const HALF = {
  oval: 'M0 0C15-10 29-32 28-58C27-80 13-94 0-104Z',
  lance: 'M0 0C9-14 18-38 17-64C16-88 7-104 0-116Z',
  heart: 'M0-4C10 9 42 6 46-24C49-54 22-82 0-106Z',
  arrow: 'M0-16C7-4 22 16 37 26C44 6 38-24 29-48C21-72 9-96 0-112Z',
  round: 'M0 0C24 0 40-17 40-39C40-62 23-78 0-78Z',
  petal: 'M0 0C16-6 25-24 21-44C17-58 7-66 0-73Z',
  split: 'M0-4C9 9 36 12 47-9C39-16 27-17 16-15C28-23 43-25 53-27C55-36 54-42 52-48C39-47 27-42 15-35C25-47 37-55 48-60C45-69 40-76 34-82C25-74 18-65 12-54C15-68 20-79 25-90C17-98 8-104 0-109Z',
};
const VEINS = {
  arrow: 'M0-104V-4M0-22L30 14M0-22L-30 14M0-46L31-26M0-46L-31-26M0-70L22-58M0-70L-22-58',
  oval: 'M0-98V0M0-26L18-44M0-26L-18-44M0-50L19-68M0-50L-19-68',
  heart: 'M0-98V-4M0-24L32-26M0-24L-32-26M0-48L27-60M0-48L-27-60',
  round: 'M0-70V0M0-22L24-40M0-22L-24-40',
  petal: 'M0-62V0',
};
const PALETTE = {
  leaf: ['#a9ee7c', '#2fae66', '#0d5a45'], deep: ['#7fdc9a', '#1d8a5f', '#083f3b'], blue: ['#a8f0d8', '#3aa795', '#0f4f5c'],
  dark: ['#6fbf9d', '#1c5b50', '#071f26'], wine: ['#f3a0a8', '#9d3d5d', '#3a1433'], lime: ['#e6f58c', '#8cc63f', '#2c7440'],
  gold: ['#ffe08a', '#8dbf4a', '#1f6b45'], sage: ['#dcf5e0', '#85c2a2', '#356d66'], pink: ['#ffd9ec', '#ff8fbd', '#b5427f'],
  white: ['#ffffff', '#f2f4e6', '#b9cdb6'], red: ['#ffb199', '#ff4f5e', '#97173f'], violet: ['#e6ccff', '#a773ff', '#5531a8'], sun: ['#fff3a6', '#ffb03a', '#d2562a'],
  // Только для эпических уровней.
  cream: ['#fffef4', '#f6efcd', '#cfc793'], silver: ['#f6fffb', '#b9ddd0', '#4c8f84'], lunar: ['#f4f9ff', '#a9ccff', '#5468cf'], jade: ['#b4ffe6', '#1cc39a', '#075450'],
  velvet: ['#6f7fae', '#262a52', '#0b0a20'], raven: ['#b79be6', '#4a3178', '#150c2b'], obsidian: ['#b9a6ff', '#33206a', '#0b0620'], blush: ['#ffe3ea', '#ff8aa6', '#b8355f'],
  ruby: ['#ff9db0', '#d9264f', '#5e0a2c'], santa: ['#f6c0ff', '#b660d2', '#4d2184'], honey: ['#fff2b0', '#ffc545', '#c8741d'],
};
/** Семейство, цвет листа и цветок. Порядок важен: первое совпадение побеждает. */
const LOOKS = [
  [/^monstera/, 'split', 'leaf'], [/^philodendron_bip/, 'split', 'deep'], [/^(alocasia|colocasia)/, 'arrow', 'dark'], [/^syngonium/, 'arrow', 'lime'],
  [/^spathiphyllum/, 'spathe', 'deep', 'white'], [/^anthurium/, 'spathe', 'deep', 'red'], [/^phalaenopsis/, 'orchid', 'deep', 'pink'],
  [/^zamioculcas/, 'fern', 'deep', 'wide'], [/^(nephrolepis|adiantum|pteris|polyscias)/, 'fern', 'lime', 'thin'],
  [/^(chamaedorea|dypsis|howea|rhapis|livistona|cycas)/, 'palm', 'leaf'],
  [/^(opuntia|schlumbergera)/, 'pads', 'leaf', 'pink'], [/^(mammillaria|euphorbia|rhipsalis)/, 'cactus', 'deep', 'pink'], [/^lithops/, 'stones', 'sage', 'sun'],
  [/^(sansevieria|aspidistra)/, 'swords', 'gold'], [/^(aloe|gasteria|haworthia)/, 'swords', 'blue'],
  [/^(chlorophytum|beaucarnea|yucca|dracaena|cordyline|tillandsia|tradescantia_spath)/, 'fountain', 'lime'], [/^(guzmania|aechmea|vriesea)/, 'fountain', 'leaf', 'red'],
  [/^(echeveria|sempervivum|aeonium|other_dry)/, 'rosette', 'sage'], [/^(saintpaulia|cyclamen)/, 'violet', 'deep', 'violet'],
  [/^(epipremnum|philodendron_hed|scindapsus|hoya|ceropegia|senecio|sedum|hedera|tradescantia|callisia|cissus|soleirolia|ficus_pumila|peperomia_rot)/, 'vine', 'leaf'],
  [/^(pilea|peperomia)/, 'coins', 'leaf'], [/^crassula/, 'coins', 'blue'], [/^(schefflera|pachira)/, 'bush', 'leaf'],
  [/^(begonia|stromanthe)/, 'broad', 'wine'], [/^(calathea|maranta|ctenanthe|fittonia|hypoestes|aglaonema|dieffenbachia)/, 'broad', 'blue'],
  [/^(strelitzia|musa|asplenium|philodendron_birkin|platycerium)/, 'broad', 'lime'],
  [/^(kalanchoe|impatiens|pelargonium|hibiscus|rhododendron|fuchsia|bougainvillea)/, 'bush', 'deep', 'red'], [/^(gardenia|jasminum)/, 'bush', 'deep', 'white'],
  [/^ficus_elastica/, 'bush', 'dark'], [/^(ficus|rosmarinus)/, 'bush', 'leaf'], [/^other_moist/, 'broad', 'leaf'], [/./, 'bush', 'leaf'],
];
/** Наряд уровней 7–10: tone красит лист номер i ([левая половина, правая, серединка]), bloom цвет цветов. */
const EPIC = {
  monstera: { tone: (s, i) => s === 7 ? ['leaf', 'leaf'] : s < 10 ? [['cream', 'leaf'], ['leaf', 'leaf', 'cream'], ['leaf', 'cream']][i % 3] : [['cream', 'jade'], ['jade', 'jade', 'cream'], ['jade', 'cream']][i % 3], bloom: s => s === 10 ? 'blush' : 'honey' },
  spathiphyllum: { tone: s => [['silver', 'deep'], ['deep', 'deep', 'silver'], ['blue', 'deep'], ['lunar', 'velvet']][s - 7], bloom: s => s === 10 ? 'lunar' : 'white' },
  alocasia: { tone: (s, i) => [['dark', 'dark'], ['velvet', 'velvet'], ['jade', 'dark', 'dark'], i % 2 ? ['jade', 'jade', 'honey'] : ['jade', 'dark', 'jade']][s - 7], bloom: () => 'honey' },
  zamioculcas: { tone: (s, i) => [['deep', 'leaf'], i % 3 ? ['deep', 'deep'] : ['raven', 'raven'], ['raven', 'raven'], ['obsidian', 'velvet']][s - 7], bloom: () => 'violet' },
  ficus_elastica: { tone: (s, i) => [['deep', 'dark'], ['cream', 'cream', 'deep'], i % 2 ? ['blush', 'blush', 'dark'] : ['blush', 'ruby'], i % 3 ? ['ruby', 'ruby', 'blush'] : ['ruby', 'velvet']][s - 7], bloom: () => 'blush' },
  opuntia: { tone: (s, i) => [['leaf', 'deep'], i % 2 ? ['santa', 'santa'] : ['sage', 'santa'], ['santa', 'raven'], i % 2 ? ['honey', 'sun'] : ['sage', 'honey']][s - 7], bloom: s => s === 10 ? 'red' : s === 9 ? 'sun' : 'pink' },
};
/** Остальные виды: светлая половина, серединка другого тона, цветы и золото. */
const plain = tone => ({ tone: (s, i) => s === 7 ? [tone, tone] : s === 8 ? [i % 2 ? tone : 'cream', tone] : s === 9 ? [tone, tone, 'silver'] : i % 2 ? ['honey', tone] : [tone, tone, 'honey'], bloom: s => s === 10 ? 'honey' : 'blush' });

let serial = 0;
export function toonArt({ species = '', kind = '', need = 'top', clay = false, stage = 0, face = 'smile', tint = '' } = {}, mood = 'calm') {
  const [, family, tone, accent] = LOOKS.find(([test]) => test.test(species)), level = stage || 6, high = level > 6 ? level : 0;
  const dress = high && (Object.entries(EPIC).find(([name]) => species.startsWith(name))?.[1] || plain(tone)), bloom = high ? dress.bloom(high) : accent;
  const key = 'pla' + ++serial, defs = new Set();
  const paint = name => { defs.add(name); return `url(#${key}${name})`; };
  let order = 0;
  const tones = (color, i) => !high || color !== tone ? [color, color] : dress.tone(high, i);
  const halves = (shape, [left, right, heart]) => `<path d="${HALF[shape]}" fill="${paint(right + 'B')}"/><path d="${HALF[shape]}" transform="scale(-1 1)" fill="${paint(left + 'A')}"/>`
    + (heart ? `<g data-up="2.6" transform="translate(0 -9) scale(.62 .76)"><path d="${HALF[shape]}" fill="${paint(heart + 'B')}"/><path d="${HALF[shape]}" transform="scale(-1 1)" fill="${paint(heart + 'A')}"/></g>` : '');
  /** Лист: место крепления, угол от вертикали, размер. Черешок идёт от горшка. */
  function leaf(shape, x, y, angle, size, color = tone, { stem = true, veins = true } = {}) {
    const side = angle < 0 ? -1 : 1, n = order++, pair = tones(color, n), dim = /dark|velvet|raven|obsidian/.test(pair[0]);
    const path = stem ? `<path d="M100 146Q${100 + (x - 100) * .25} ${y + (146 - y) * .35} ${x} ${y}" fill="none" stroke="${PALETTE[pair[0] === 'cream' ? pair[1] : pair[0]][1]}" stroke-width="3.4" stroke-linecap="round"/>` : '';
    return `${path}<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})"><g class="pl-leaf" style="--side:${side};--n:${n % 7}">
      ${halves(shape, pair)}
      ${veins ? `<path d="${VEINS[shape] || 'M0-96V-2'}" fill="none" stroke="#fff" stroke-opacity="${dim ? .62 : .3}" stroke-width="${dim ? 2.6 : 1.8}" stroke-linecap="round"/>` : ''}</g></g>`;
  }
  const blade = (x, angle, length, width, bend, color = tone) => { const [left, right] = tones(color, order); return `<g transform="translate(${x} 146) rotate(${angle})"><g class="pl-leaf" style="--side:${angle < 0 ? -1 : 1};--n:${order++ % 7}">
    <path d="M${-width} 0Q${-width * 1.5} ${-length * .6} ${bend} ${-length}Q${width * 1.7} ${-length * .55} ${width} 0Z" fill="${paint(left + 'A')}"/>
    <path data-up="1.6" d="M0 0Q${width * .2} ${-length * .58} ${bend} ${-length}Q${width * 1.7} ${-length * .55} ${width} 0Z" fill="${paint(right + 'B')}"/></g></g>`; };
  const frond = (angle, length, count, size, shape) => {
    const pair = tones(tone, order).slice(0, 2); let leaves = '';
    for (let i = 1; i <= count; i++) {
      const y = -length * (.2 + .78 * i / count), grow = size * (1.15 - .5 * i / count);
      for (const side of [-1, 1]) leaves += `<g transform="translate(0 ${y}) rotate(${side * 58}) scale(${grow * (side < 0 ? 1 : .96)})">${halves(shape, pair)}</g>`;
    }
    return `<g transform="translate(100 148) rotate(${angle})"><g class="pl-leaf" style="--side:${angle < 0 ? -1 : 1};--n:${order++ % 7}"><path d="M0 0V${-length}" stroke="${PALETTE[pair[0]][1]}" stroke-width="4" stroke-linecap="round"/>${leaves}
      <g transform="translate(0 ${-length}) scale(${size * .8})">${halves(shape, pair)}</g></g></g>`;
  };
  const flower = (x, y, size, color = bloom, petals = 5) => `<g transform="translate(${x} ${y}) scale(${size})">${Array.from({ length: petals }, (_, i) =>
    `<g transform="rotate(${i * 360 / petals})"><path d="M0 0C-13-7-14-25 0-30C14-25 13-7 0 0Z" fill="${paint(color + 'A')}"/></g>`).join('')}<circle r="6" fill="${paint(color === 'sun' || color === 'honey' ? 'redA' : 'sunA')}"/></g>`;
  /** Цветок на своей ножке из горшка. */
  const stalk = (x, y, size, petals = 5) => `<path d="M100 146Q${100 + (x - 100) * .2} ${y + (146 - y) * .3} ${x} ${y}" fill="none" stroke="#63b56c" stroke-width="3" stroke-linecap="round"/>` + flower(x, y, size, bloom, petals);
  /** Крыло спатифиллума с початком. */
  const sail = (x, y, angle, size, cob = true) => leaf('heart', x, y, angle, size, bloom, { veins: false }) + (!cob ? '' : `<rect x="${x - 6 * size}" y="${y - 58 * size}" width="${12 * size}" height="${50 * size}" rx="${6 * size}" fill="${paint(bloom === 'blush' ? 'honeyA' : 'sunA')}" transform="rotate(${angle} ${x} ${y})"/>`);
  const pad = (x, y, angle, size) => { const [left, right] = tones(tone, order); return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})"><g class="pl-leaf stiff" style="--side:${angle < 0 ? -1 : 1};--n:${order++ % 7}"><ellipse cy="-42" rx="31" ry="44" fill="${paint((order % 2 ? left : right) + 'A')}"/><path d="M0-86C22-84 31-62 31-42C31-18 18 0 0 2C14-14 18-60 0-86Z" fill="${paint(right + 'B')}"/>
    ${[[-14, -60], [3, -68], [-5, -42], [13, -48], [-16, -28], [6, -20]].map(([a, b]) => `<path d="M${a - 3} ${b}h6M${a} ${b - 3}v6" stroke="#fff" stroke-opacity=".75" stroke-width="1.7" stroke-linecap="round"/>`).join('')}</g></g>`; };
  /** Листья, которые добавляют эпические уровни: [с какого уровня, …]. Дальние идут первыми. */
  const more = (list, make) => high ? list.filter(([from]) => high >= from).map(([, ...args]) => make(...args)).join('') : '';
  const flowers = list => high ? list.filter(([from]) => high >= from).map(([, ...args]) => stalk(...args)).join('') : '';

  const draw = {
    split: () => more([[7, 34, 116, -86, .56], [7, 166, 114, 86, .56], [7, 100, 62, 3, .66], [9, 44, 78, -46, .56], [9, 156, 76, 46, .56], [10, 72, 44, -20, .52], [10, 130, 44, 20, .52]], (x, y, a, s) => leaf('split', x, y, a, s))
      + leaf('split', 52, 104, -58, .62) + leaf('split', 150, 102, 60, .62) + leaf('split', 74, 78, -24, .72) + leaf('split', 130, 80, 27, .7) + leaf('split', 101, 104, 2, .84)
      + more([[9, 50, 42, -34, .54], [9, 152, 44, 34, .52], [10, 101, 30, 2, .56], [10, 30, 86, -52, .42], [10, 172, 86, 52, .42]], sail),
    arrow: () => more([[7, 36, 122, -72, .6], [7, 164, 120, 72, .6], [7, 101, 66, 3, .68], [9, 58, 72, -32, .58], [9, 146, 70, 33, .58], [10, 82, 46, -13, .56], [10, 122, 46, 14, .56]], (x, y, a, s) => leaf('arrow', x, y, a, s))
      + leaf('arrow', 58, 104, -44, .72) + leaf('arrow', 144, 104, 46, .72) + leaf('arrow', 82, 84, -13, .74) + leaf('arrow', 122, 92, 19, .8),
    broad: () => more([[7, 56, 112, -76, .72], [7, 144, 112, 76, .72], [7, 100, 86, 0, .9], [9, 74, 88, -40, .8], [9, 126, 88, 40, .8]], (x, y, a, s) => leaf('oval', x, y, a, s))
      + leaf('oval', 66, 122, -58, .78) + leaf('oval', 134, 122, 58, .78) + leaf('oval', 78, 108, -28, .92) + leaf('oval', 122, 108, 29, .92) + leaf('oval', 100, 112, 1, 1) + flowers([[9, 62, 66, .7], [9, 140, 62, .74], [10, 100, 34, .9]]),
    spathe: () => more([[7, 60, 112, -80, .74], [7, 140, 112, 80, .74], [7, 88, 96, -18, .9], [8, 114, 96, 20, .9], [10, 72, 98, -50, .8], [10, 128, 98, 50, .8]], (x, y, a, s) => leaf('lance', x, y, a, s))
      + leaf('lance', 66, 122, -62, .78) + leaf('lance', 134, 122, 62, .78) + leaf('lance', 80, 112, -36, .86) + leaf('lance', 120, 112, 36, .86) + leaf('lance', 100, 116, -8, .8)
      + (high ? more([[7, 74, 60, -18, .5], [7, 130, 64, 20, .48], [7, 102, 44, 2, .52], [8, 48, 82, -38, .42], [8, 156, 84, 40, .42], [9, 86, 26, -8, .44], [10, 124, 26, 12, .44]], sail)
        : [[82, 66, -14, .52], [122, 74, 16, .46]].map(([x, y, angle, size], i) => sail(x, y, angle, size, level > 3 + i)).join('')),
    bush: () => { const top = high >= 9 ? 30 : high ? 42 : 56;
      return `<path d="M100 148C98 118 103 92 100 ${top}" stroke="#6b4a3a" stroke-width="${high ? 7.5 : 6}" stroke-linecap="round" fill="none"/>`
      + more([[7, 99, 118, -92, .6], [7, 101, 116, 92, .6], [7, 101, 94, -62, .66], [7, 101, 92, 64, .66], [9, 101, 72, -58, .6], [9, 101, 70, 60, .6], [10, 101, 52, -48, .54], [10, 101, 50, 50, .54]], (x, y, a, s) => leaf('oval', x, y, a, s, tone, { stem: false }))
      + [[100, 128, -72, .56], [100, 126, 72, .58], [100, 108, -52, .64], [100, 104, 54, .64], [100, 84, -36, .64], [100, 80, 38, .62], [100, top + 8, 0, .56]].map(([x, y, a, s]) => leaf('oval', x, y, a, s, tone, { stem: false })).join('')
      + (accent ? flower(70, 74, .82) + flower(134, 88, .74) + flower(104, 38, .9) : '') + more([[9, 62, 62, .62], [9, 140, 70, .62], [10, 72, 22, .6], [10, 128, 20, .62], [10, 158, 104, .54], [10, 42, 100, .54]], flower); },
    fern: () => { const wide = accent === 'wide';
      return more(wide ? [[7, -70, 84], [7, 70, 84], [7, -33, 116], [8, 34, 116], [9, -9, 134], [9, 11, 134], [10, -56, 104], [10, 58, 104]] : [[7, -84, 74], [7, 84, 74], [7, -28, 118], [8, 30, 118], [9, 1, 128], [10, -56, 104], [10, 57, 104]], (a, l) => frond(a, l, wide ? 6 : 8, wide ? .3 : .19, wide ? 'oval' : 'lance'))
      + (wide ? [[-46, 92], [46, 92], [-20, 112], [22, 110], [0, 120]] : [[-68, 82], [68, 82], [-42, 100], [42, 100], [-14, 112], [16, 110]]).map(([a, l]) => frond(a, l, wide ? 5 : 8, wide ? .3 : .19, wide ? 'oval' : 'lance')).join('')
      + flowers([[9, 78, 92, .5], [9, 124, 90, .5], [10, 100, 66, .62]]); },
    palm: () => more([[7, -80, 88], [7, 80, 88], [7, -17, 124], [8, 18, 124], [9, -48, 112], [9, 48, 112]], (a, l) => frond(a, l, 7, .3, 'lance')) + [[-62, 96], [62, 96], [-34, 112], [34, 112], [0, 118]].map(([a, l]) => frond(a, l, 6, .3, 'lance')).join('') + flowers([[9, 80, 88, .54], [9, 122, 86, .54], [10, 100, 60, .66]]),
    swords: () => more([[7, 68, -32, 84, 9, -8], [7, 132, 32, 84, 9, 8], [7, 93, -5, 136, 11, -3], [8, 108, 6, 134, 11, 3], [9, 78, -14, 122, 10, -5], [9, 122, 15, 122, 10, 5], [10, 100, 1, 150, 12, 2]], (...args) => blade(...args))
      + [[74, -20, 88, 9, -6], [126, 20, 90, 9, 6], [86, -8, 116, 11, -3], [114, 9, 112, 11, 4], [100, 0, 130, 12, 2]].map(args => blade(...args)).join('') + flowers([[9, 60, 84, .6], [9, 142, 82, .6], [10, 100, 58, .74]]),
    fountain: () => more([[7, 90, -82, 84, 7, -24], [7, 110, 82, 84, 7, 24], [7, 96, -28, 122, 8, -13], [8, 104, 29, 122, 8, 13], [9, 100, 2, 134, 9, 3], [10, 94, -52, 112, 8, -20], [10, 106, 52, 112, 8, 20]], (...args) => blade(...args))
      + [[92, -64, 92, 7, -22], [108, 64, 92, 7, 22], [94, -40, 108, 8, -18], [106, 40, 108, 8, 18], [97, -16, 116, 8, -9], [103, 18, 114, 8, 9]].map(args => blade(...args)).join('')
      + (accent ? leaf('petal', 100, 96, -24, .62, accent, { veins: false }) + leaf('petal', 100, 96, 24, .62, accent, { veins: false }) + leaf('petal', 100, 92, 0, .8, accent, { veins: false }) : '') + flowers([[9, 70, 72, .56], [9, 134, 72, .56], [10, 100, 46, .7]]),
    rosette: () => more([[7, 100, 142, -92, 1.16], [7, 100, 142, 92, 1.16], [7, 100, 134, -14, 1.3], [8, 100, 134, 14, 1.3], [9, 100, 138, -40, 1.3], [9, 100, 138, 40, 1.3]], (x, y, a, s) => leaf('petal', x, y, a, s, tone, { stem: false, veins: false }))
      + [[-78, 1.05], [78, 1.05], [-52, 1.1], [52, 1.1], [-26, 1.1], [26, 1.1], [0, 1.12]].map(([a, s]) => leaf('petal', 100, 140, a, s, tone, { stem: false, veins: false })).join('')
      + [[-54, .74], [54, .74], [-20, .78], [20, .78]].map(([a, s]) => leaf('petal', 100, 140, a, s, 'pink', { stem: false, veins: false })).join('') + leaf('petal', 100, 141, 0, .5, tone, { stem: false, veins: false }) + flowers([[9, 70, 40, .6], [9, 132, 44, .56], [10, 100, 22, .76]]),
    violet: () => more([[7, 100, 142, -92, .84], [7, 100, 142, 92, .84], [7, 100, 136, -30, 1], [8, 100, 136, 30, 1]], (x, y, a, s) => leaf('round', x, y, a, s, tone, { stem: false }))
      + [[-74, .8], [74, .8], [-46, .84], [46, .84], [-14, .7], [14, .7]].map(([a, s]) => leaf('round', 100, 144, a, s, tone, { stem: false })).join('') + flower(76, 86, .78) + flower(124, 86, .78) + flower(100, 68, .92) + more([[7, 56, 104, .66], [7, 144, 104, .66], [8, 78, 56, .7], [9, 124, 54, .7], [10, 100, 34, .86]], flower),
    vine: () => more([[7, 34, 194, -160, .38], [7, 166, 194, 160, .38], [7, 58, 92, -58, .52], [8, 142, 92, 58, .52], [9, 84, 70, -16, .56], [9, 118, 68, 18, .56], [10, 100, 48, 2, .58]], (x, y, a, s) => leaf('heart', x, y, a, s))
      + [[54, 142, -118, .46], [146, 142, 118, .46], [44, 168, -146, .42], [156, 168, 146, .42]].map(([x, y, a, s]) => leaf('heart', x, y, a, s)).join('')
      + [[70, 114, -48, .56], [130, 114, 48, .56], [82, 94, -18, .6], [120, 96, 22, .58], [101, 118, 2, .62]].map(([x, y, a, s]) => leaf('heart', x, y, a, s)).join('') + flowers([[9, 62, 62, .52], [9, 142, 60, .52], [10, 100, 34, .62]]),
    coins: () => more([[7, 40, 122, -50, .54], [7, 160, 122, 50, .54], [7, 58, 62, -24, .54], [8, 144, 62, 24, .54], [9, 86, 34, -8, .52], [9, 118, 34, 9, .52], [10, 36, 88, -40, .48], [10, 164, 88, 40, .48]], (x, y, a, s) => leaf('round', x, y, a, s))
      + [[56, 104, -30, .6], [144, 104, 30, .6], [74, 74, -14, .62], [128, 74, 14, .62], [101, 58, 0, .62], [100, 116, 0, .58]].map(([x, y, a, s]) => leaf('round', x, y, a, s)).join('') + flowers([[9, 72, 48, .46], [9, 130, 46, .46], [10, 101, 14, .56]]),
    pads: () => more([[7, 70, 148, -34, .7], [7, 134, 148, 36, .68], [8, 150, 74, 52, .5], [9, 56, 82, -34, .52], [9, 110, 40, 14, .5], [10, 40, 118, -62, .46]], pad)
      + pad(76, 112, -46, .72) + pad(126, 104, 42, .74) + pad(100, 150, 0, 1) + pad(92, 72, -16, .66) + flower(80, 24, .62) + flower(150, 58, .54) + more([[7, 34, 84, .5], [8, 176, 52, .5], [9, 36, 48, .52], [9, 116, 6, .62], [9, 128, 78, .46], [10, 16, 102, .5], [10, 70, 62, .46], [10, 164, 90, .46]], flower),
    cactus: () => { if (level < 6) return pad(100, 150, 0, [0, .34, .48, .62, .76, .9][level]) + (level > 3 ? flower(100, 150 - 84 * (level > 4 ? .9 : .76), .5 + level * .04) : '');
      const [left, right] = tones(tone, order++); return more([[7, 64, 146, -26, .62], [7, 138, 146, 28, .6], [9, 58, 104, -30, .4], [9, 146, 104, 32, .4]], pad) + `<g class="pl-leaf stiff" style="--side:1;--n:0;transform-origin:100px 150px"><rect x="66" y="42" width="68" height="112" rx="34" fill="${paint(left + 'A')}"/><path d="M100 42C120 44 134 58 134 76V154H112C120 110 118 66 100 42Z" fill="${paint(right + 'B')}"/>
      ${[78, 92, 108, 122].map(x => `<path d="M${x} 62V146" stroke="#fff" stroke-opacity=".5" stroke-width="2.4" stroke-dasharray="1 11" stroke-linecap="round"/>`).join('')}</g>` + flower(100, 40, .8) + more([[7, 48, 100, .5], [8, 156, 100, .5], [9, 80, 46, .56], [9, 122, 46, .56], [10, 100, 22, .7]], flower); },
    stones: () => [[76, 128, .8], [126, 128, .76], [101, 120, 1], ...(high ? [[56, 134, .56], [146, 134, .54]] : []), ...(high > 8 ? [[88, 98, .6], [118, 100, .56]] : [])].map(([x, y, s], i) => { const [left, right] = high ? dress.tone(high, i) : ['sage', 'sage']; return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-30 32C-34-10-22-28-3-28V34Z" fill="${paint(left + 'A')}"/><path d="M30 32C34-10 22-28 3-28V34Z" fill="${paint(right + 'B')}"/></g>`; }).join('') + flower(101, high > 8 ? 74 : 86, high ? 1 : .8, high ? bloom : 'sun', 9) + more([[8, 66, 104, .62], [9, 138, 104, .62], [10, 100, 46, .8]], (x, y, s) => flower(x, y, s, bloom, 9)),
    orchid: () => { const arm = (list, n, bend) => `<g class="pl-leaf" style="--side:${bend};--n:${n};transform-origin:100px 146px">${list}</g>`;
      return leaf('lance', 82, 144, -74, .7, tone, { stem: false }) + leaf('lance', 118, 144, 74, .7, tone, { stem: false }) + leaf('lance', 92, 142, -44, .58, tone, { stem: false }) + more([[7, 108, 142, 44, .62], [9, 100, 142, 2, .6]], (x, y, a, s) => leaf('lance', x, y, a, s, tone, { stem: false }))
      + arm(`<path d="M100 146C96 96 92 52 128 34C146 26 160 38 166 54" fill="none" stroke="#6fbf6a" stroke-width="4" stroke-linecap="round"/>${flower(98, 74, .84)}${flower(112, 42, .94)}${flower(144, 32, .86)}${flower(166, 58, .66)}`, 2, 1)
      + (high ? arm(`<path d="M100 146C104 100 92 66 62 52C44 46 32 60 28 76" fill="none" stroke="#6fbf6a" stroke-width="4" stroke-linecap="round"/>${flower(80, 66, .8)}${flower(52, 52, .86)}${flower(28, 78, .62)}${high > 8 ? flower(100, 104, .66) + flower(70, 92, .6) + flower(132, 74, .6) : ''}${high > 9 ? flower(84, 26, .8) + flower(172, 86, .56) : ''}`, 4, -1) : ''); },
  };
  const made = draw[family](), plant = high || family === 'cactus' ? made : grown(made, [0, 1, 2, 4, 6, 8, 9][level]);

  // Горшок: свой цвет вида или выбранный человеком.
  const usual = !tint || tint.toLowerCase() === '#f3e9e1';
  const pot = !usual ? ['color-mix'] : clay ? ['#ffc09a', '#d2673f', '#6d2a26'] : { moist: ['#c9f1ff', '#4b9dff', '#1e2f8f'], top: ['#fff1d8', '#ffab57', '#a8402f'], dry: ['#ffe3ee', '#f77fa7', '#7a2467'] }[kind === 'cactus' ? 'dry' : need] || ['#fff1d8', '#ffab57', '#a8402f'];
  if (!usual) { const c = [1, 3, 5].map(at => parseInt(tint.slice(at, at + 2), 16)), code = list => '#' + list.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join(''); pot.splice(0, 1, code(c.map(v => v + (255 - v) * .72)), code(c), code(c.map((v, i) => v * .42 + [22, 6, 30][i]))); }

  const gradients = [...defs].map(name => {
    const [light, mid, dark] = PALETTE[name.slice(0, -1)];
    return `<linearGradient id="${key}${name}" x1="0" y1="0" x2=".5" y2="1"><stop stop-color="${name.endsWith('A') ? light : mid}"/><stop offset=".62" stop-color="${name.endsWith('A') ? mid : dark}"/><stop offset="1" stop-color="${dark}"/></linearGradient>`;
  }).join('');
  return `<svg class="pl-art mood-${mood}" viewBox="-16 10 232 214" aria-hidden="true"><defs>${gradients}<linearGradient id="${key}pot" x1="0" y1="0" x2="1" y2=".7"><stop stop-color="${pot[0]}"/><stop offset=".45" stop-color="${pot[1]}"/><stop offset="1" stop-color="${pot[2]}"/></linearGradient></defs>
    <ellipse cx="100" cy="213" rx="50" ry="7" fill="#000" opacity=".34"/><g class="pl-body"><ellipse cx="100" cy="149" rx="44" ry="8" fill="#2a1712"/>${plant}
    <path d="M55 149C57 184 62 203 74 210Q100 216 126 210C138 203 143 184 145 149Q100 163 55 149Z" fill="url(#${key}pot)"/><path d="M55 149Q100 163 145 149L144 157Q100 171 56 157Z" fill="#fff" opacity=".34"/><path d="M64 166C66 186 70 198 77 204" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>
    ${toonFace(face, mood, !usual && [1, 3, 5].reduce((sum, at, i) => sum + parseInt(tint.slice(at, at + 2), 16) * [.3, .59, .11][i], 0) < 105)}</g></svg>`;
}

const ring = (x, y, r) => { const k = r * .5523; return `M${x + r} ${y}C${x + r} ${y + k} ${x + k} ${y + r} ${x} ${y + r}C${x - k} ${y + r} ${x - r} ${y + k} ${x - r} ${y}C${x - r} ${y - k} ${x - k} ${y - r} ${x} ${y - r}C${x + k} ${y - r} ${x + r} ${y - k} ${x + r} ${y}Z`; };
/** Мордочка тем же пером. Настроение меняет глаза и рот у любой. */
export function toonFace(face = 'smile', mood = 'calm', dark = false) {
  const INK = dark ? '#f4edff' : '#1a1230', SHINE = dark ? '#4a4380' : '#fff', line = (d, more = '') => `<path d="${d}" class="pl-line"${dark ? ` style="stroke:${INK}"` : ''}${more}/>`;
  if (face === 'none') return '';
  const glad = mood === 'joy' || mood === 'bliss', sad = mood === 'thirst', shut = glad || mood === 'sleep' || face === 'sleepy';
  const eye = (x, i) => {
    const out = x < 100 ? -1 : 1;
    if (glad || face === 'wink' && i && !sad) return line(`M${x - 7} 177q7-10 14 0`);
    if (shut) return line(`M${x - 7} 174q7 7 14 0`);
    const brow = sad || face === 'grumpy' ? line(sad ? `M${x + out * 9} 165L${x - out * 5} 162` : `M${x + out * 9} 162L${x - out * 6} 167`, ' stroke-width="2.6"') : '';
    const pupil = {
      beads: `<ellipse cx="${x}" cy="175.5" rx="3.7" ry="4.3" fill="${INK}"/>`,
      big: `<ellipse cx="${x}" cy="174" rx="8.6" ry="10" fill="${INK}"/><circle cx="${x + 2.8}" cy="170" r="3.5" fill="${SHINE}"/><circle cx="${x - 3}" cy="178.5" r="1.9" fill="${SHINE}" opacity=".8"/>`,
      love: `<path d="M${x} 183C${x - 13} 174 ${x - 8} 165 ${x} 170.5C${x + 8} 165 ${x + 13} 174 ${x} 183Z" fill="#f2355f"/><circle cx="${x + 3}" cy="172.4" r="1.4" fill="${SHINE}"/>`,
      star: `<path d="M${Array.from({ length: 10 }, (_, k) => { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 3.7 : 8.6; return `${(x + Math.cos(a) * r).toFixed(1)} ${(175 + Math.sin(a) * r).toFixed(1)}`; }).join('L')}Z" fill="${INK}"/><circle cx="${x + 1.4}" cy="173" r="1.7" fill="${SHINE}"/>`,
    }[face] || `<ellipse cx="${x}" cy="175" rx="5.6" ry="${mood === 'wonder' ? 8.4 : 7.4}" fill="${INK}"/><circle cx="${x + 1.9}" cy="172" r="2.3" fill="${SHINE}"/><circle cx="${x - 1.6}" cy="178" r="1.2" fill="${SHINE}" opacity=".7"/>`;
    return `<g class="pl-eye" style="transform-origin:${x}px 175px">${pupil}</g>` + (face === 'lashes' ? [[-1, 5], [1, 6.4], [3, 7]].map(([dx, up]) => line(`M${x + out * (4 + dx * .7)} ${168 + Math.abs(dx - 1) * .5}l${out * (1.2 + dx * .5)} ${-up * .6}`, ' stroke-width="1.8"')).join('') : '') + brow;
  };
  const smile = 'M94 183q6 6 12 0', open = '<path d="M92 181q8 15 16 0Z" fill="#7d1f3f" stroke="#1a1230" stroke-width="2.4" stroke-linejoin="round"/>';
  const mouth = mood === 'joy' ? open : sad ? line('M93 188q7-8 14 0') : mood === 'sleep' ? `<circle cx="100" cy="185" r="2.6" fill="${INK}"/>` : mood === 'wonder' ? '<ellipse cx="100" cy="186" rx="3.6" ry="4.6" fill="#7d1f3f"/>'
    : face === 'grumpy' ? line('M94 187q6-4 12 0') : face === 'teeth' ? `<path d="M89 181Q100 199 111 181Z" fill="${INK}"/><path d="M91.4 182.4Q100 189.4 108.6 182.4Z" fill="#fff"/>` : line(smile);
  const extra = { cat: `<path d="M97.4 179.6L102.6 179.6L100 182.6Z" fill="#ff6f91"/>` + [[-1, 180, 177], [-1, 184, 184], [1, 180, 177], [1, 184, 184]].map(([s, a, b]) => line(`M${100 + s * 23} ${a}L${100 + s * 36} ${b}`, ' stroke-width="1.7"')).join(''),
    glasses: line(ring(84, 175, 11.4), ' stroke-width="2.4"') + line(ring(116, 175, 11.4), ' stroke-width="2.4"') + line('M95.4 173.6Q100 170.6 104.6 173.6', ' stroke-width="2.4"'),
    vampire: '<path d="M95.2 184.6L98.6 185.8L96.4 190.6Z" fill="#fff"/><path d="M104.8 184.6L101.4 185.8L103.6 190.6Z" fill="#fff"/>' }[face] || '';
  const beard = face === 'moustache' ? `<path d="M100 181.6C95 178 87 180 82.6 186.4C88 188.8 96 188.4 100 184.8C104 188.4 112 188.8 117.4 186.4C113 180 105 178 100 181.6Z" fill="#4a2a22"/>` : '';
  const cheeks = '<ellipse cx="72" cy="186" rx="6" ry="3.6" fill="#ff6f91" opacity=".55"/><ellipse cx="128" cy="186" rx="6" ry="3.6" fill="#ff6f91" opacity=".55"/>';
  return cheeks + eye(84, 0) + eye(116, 1) + (beard && mood === 'calm' ? '' : mouth) + beard + extra;
}
