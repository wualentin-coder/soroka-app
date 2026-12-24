import { PALETTE, flora, hasForm } from './glow-plants-flora.mjs';
import { grown } from './glow-plants-growth.mjs';
import { isToon, toonArt } from './glow-plants-toon.mjs';

// Персонаж растения. Лист рисуется двумя половинами, чтобы у него были свет и тень.
// Позу и настроение задают переменные CSS: --droop 0…1 опускает листья, остальное делает класс mood-*.
let serial = 0;

export function plantArt(plant = {}, mood = 'calm') {
  if (isToon(plant.matter)) return toonArt(plant, mood);
  if (mood === 'bliss') mood = 'joy';
  const { species = '', kind = '', need = 'top', clay = false, stage = 0 } = plant;
  const key = 'pla' + ++serial, defs = new Set();
  const paint = name => { defs.add(name); return `url(#${key}${name})`; };
  const draw = hasForm(species, stage) ? flora(species, paint, stage) : grown(flora(species, paint), stage);

  const pot = clay ? ['#ffc09a', '#d2673f', '#6d2a26'] : { moist: ['#c9f1ff', '#4b9dff', '#1e2f8f'], top: ['#fff1d8', '#ffab57', '#a8402f'], dry: ['#ffe3ee', '#f77fa7', '#7a2467'] }[kind === 'cactus' ? 'dry' : need] || ['#fff', '#aab', '#445'];
  const eye = x => mood === 'joy' ? `<path d="M${x - 7} 177q7-10 14 0" class="pl-line"/>` : mood === 'sleep' ? `<path d="M${x - 7} 174q7 7 14 0" class="pl-line"/>`
    : `<g class="pl-eye" style="transform-origin:${x}px 175px"><ellipse cx="${x}" cy="175" rx="5.6" ry="${mood === 'wonder' ? 8.4 : 7.4}" fill="#1a1230"/><circle cx="${x + 1.9}" cy="172" r="2.3" fill="#fff"/><circle cx="${x - 1.6}" cy="178" r="1.2" fill="#fff" opacity=".7"/></g>${mood === 'thirst' ? `<path d="M${x < 100 ? x - 9 : x + 9} 165L${x < 100 ? x + 5 : x - 5} 162" class="pl-line" stroke-width="2.6"/>` : ''}`;
  const mouth = { joy: '<path d="M92 181q8 15 16 0Z" fill="#7d1f3f" stroke="#1a1230" stroke-width="2.4" stroke-linejoin="round"/>', calm: '<path d="M94 183q6 6 12 0" class="pl-line"/>', thirst: '<path d="M93 188q7-8 14 0" class="pl-line"/>',
    sleep: '<circle cx="100" cy="185" r="2.6" fill="#1a1230"/>', wonder: '<ellipse cx="100" cy="186" rx="3.6" ry="4.6" fill="#7d1f3f"/>' }[mood];
  const gradients = [...defs].map(name => {
    const [light, mid, dark] = PALETTE[name.slice(0, -1)];
    return `<linearGradient id="${key}${name}" x1="0" y1="0" x2=".5" y2="1"><stop stop-color="${name.endsWith('A') ? light : mid}"/><stop offset=".62" stop-color="${name.endsWith('A') ? mid : dark}"/><stop offset="1" stop-color="${dark}"/></linearGradient>`;
  }).join('');
  return `<svg class="pl-art mood-${mood}" viewBox="-16 10 232 214" aria-hidden="true"><defs>${gradients}<linearGradient id="${key}pot" x1="0" y1="0" x2="1" y2=".7"><stop stop-color="${pot[0]}"/><stop offset=".45" stop-color="${pot[1]}"/><stop offset="1" stop-color="${pot[2]}"/></linearGradient></defs>
    <ellipse cx="100" cy="213" rx="50" ry="7" fill="#000" opacity=".34"/><g class="pl-body"><ellipse cx="100" cy="149" rx="44" ry="8" fill="#2a1712"/>${draw}
    <path d="M55 149C57 184 62 203 74 210Q100 216 126 210C138 203 143 184 145 149Q100 163 55 149Z" fill="url(#${key}pot)"/><path d="M55 149Q100 163 145 149L144 157Q100 171 56 157Z" fill="#fff" opacity=".34"/><path d="M64 166C66 186 70 198 77 204" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="74" cy="185" rx="6" ry="3.6" fill="#ff6f91" opacity=".55"/><ellipse cx="126" cy="185" rx="6" ry="3.6" fill="#ff6f91" opacity=".55"/>${eye(84)}${eye(116)}${mouth}</g></svg>`;
}
