// Облик растения на каждом уровне. Сам опыт считает сервер: _shared/plants-growth.ts.
export const LEVEL_NAMES = ['Росток', 'Кроха', 'Малыш', 'Подросток', 'Юниор', 'Крепыш', 'Пышка', 'Гордость дома', 'Великан', 'Легенда'];

const SIZE = [0, 0, .54, .60, .67, .74, .81, .87, .93, 1, 1], BLOOM = /url\(#pla\d+(red|white|pink|magenta|coral|sun|violet|petalum)[AB]\)/;
const digits = text => (text.match(/-?(?:\d+\.\d+|\.\d+|\d+)/g) || []).map(Number);
const seat = element => { const text = element.getAttribute('transform') || '', get = name => digits(text.match(new RegExp(name + '\\(([^)]*)\\)'))?.[1] || ''); const [x = 100, y = 149] = get('translate'), [angle = 0] = get('rotate'), [size = 1] = get('scale'); return { x, y, angle, size }; };
const seat0 = e => /translate/.test(e.getAttribute('transform') || '') ? seat(e) : { ...seat(e), y: 0 };
/** Длина листа от черешка до кончика в его собственных единицах. */
const reach = leaf => Math.max(20, ...[...leaf.children].map(e => e.tagName === 'g' ? -seat0(e).y + reach(e) * seat0(e).size * Math.cos(seat0(e).angle * Math.PI / 180) : e.tagName === 'rect' ? +e.getAttribute('height') : e.tagName === 'ellipse' ? 86 : e.tagName === 'path' && !/[a-z]/.test((e.getAttribute('d') || '').replace(/Z/g, '')) ? Math.max(0, ...digits(e.getAttribute('d')).filter((_, i) => i % 2).map(v => -v)) : 0));

/** Рисунок взрослого растения превращает в рисунок нужного уровня. С третьего уровня листья остаются на своих местах и добавляются новые. */
export function grown(markup, stage) {
  if (!stage || stage >= 9) return markup;
  const holder = document.createElement('template'); holder.innerHTML = `<svg>${markup}</svg>`;
  const root = holder.content.firstChild, kids = [...root.children], base = [], leaves = [], puffs = [], strands = [], blooms = [];
  for (let i = 0; i < kids.length; i++) {
    let one = kids[i], stem = null;
    const next = kids[i + 1];
    if (one.tagName === 'path' && next?.tagName === 'g' && next.querySelector('.pl-leaf') && next.getAttribute('transform') && +one.getAttribute('stroke-width') <= 3.6) {
      const [x, y] = digits(one.getAttribute('d')).slice(-2), at = seat(next);
      if (Math.hypot(at.x - x, at.y - y) < 16) { stem = one; one = next; i++; }
    }
    const leaf = one.matches('.pl-leaf') ? one : one.querySelector('.pl-leaf');
    if (!leaf) { base.push(one); continue; }
    const unit = { one, stem, leaf, ...seat(one) }, fixed = leaf.style.transformOrigin;
    if (fixed) { [unit.x, unit.y] = digits(fixed); }
    if (fixed && Math.abs(+leaf.style.getPropertyValue('--side')) < .2) strands.push(unit);
    else if (BLOOM.test(one.innerHTML.match(/url\([^)]*\)/)?.[0] || '')) blooms.push(unit);
    else if (!fixed) leaves.push(unit);
    else if (leaf.children.length === 1 && leaf.firstElementChild.tagName !== 'path') { const at = leaf.firstElementChild; Object.assign(unit, at.tagName === 'circle' ? { x: +at.getAttribute('cx'), y: +at.getAttribute('cy') } : seat(at)); puffs.push(unit); }
    else blooms.push(unit);
  }
  if (!leaves.length && blooms.some(u => !u.leaf.style.transformOrigin)) leaves.push(...blooms.splice(0)); // листья сами яркие, как у кордилины
  if (!leaves.length && !puffs.length && !strands.length) {
    // Камешки и веточки: сначала один, потом два, потом все.
    const stones = base.filter(e => e.tagName === 'g'), list = (stones.length ? stones.sort((a, b) => Math.abs(seat(a).x - 100) - Math.abs(seat(b).x - 100)) : blooms.splice(0).map(u => u.one).reverse()), size = [0, .62, .66][stage] || SIZE[stage];
    const show = [...list.slice(0, stage < 3 ? stage : Math.round(3 + (list.length - 3) * Math.min(1, (stage - 3) / 4))), ...(stage > 5 ? blooms.map(u => u.one) : [])];
    return kids.filter(e => show.includes(e)).map(e => { e.setAttribute('transform', `translate(100 149) scale(${size}) translate(-100 -149) ${e.getAttribute('transform') || ''}`); return e.outerHTML; }).join('');
  }
  // Сначала самый прямой лист, затем те, что держат куст в равновесии.
  const pull = u => u.x - 100 + 60 * u.size * Math.sin(u.angle * Math.PI / 180), order = [];
  if (leaves.some(u => u.leaf.style.getPropertyValue('--lean'))) order.push(...leaves);
  else for (let rest = [...leaves], sum = 0; rest.length;) { const cost = u => Math.abs(sum + pull(u)) + Math.abs(u.angle) * (order.length ? .15 : 1.2), best = rest.reduce((a, b) => cost(b) < cost(a) ? b : a); sum += pull(best); order.push(best); rest = rest.filter(u => u !== best); }

  const joined = !!order[0]?.leaf.style.getPropertyValue('--lean'); // у кактуса новая лепёшка вырастает из старой
  if (stage < (joined ? 2 : 3)) return sprout(order[0], puffs[0] || strands[0], stage);
  const k = SIZE[stage], part = s => Math.max(0, Math.min(1, (s - 3) / 6)), out = new Set(base), young = new Map();
  const count = (n, s, least) => s < 3 ? 0 : Math.min(n, Math.round(least + (n - least) * part(s)));
  const take = (list, least, s = stage) => { const now = count(list.length, s, Math.min(list.length, least)), before = s > 3 ? count(list.length, s - 1, Math.min(list.length, least)) : now; list.slice(0, now).forEach((u, i) => { out.add(u.one); if (u.stem) out.add(u.stem); if (i >= before) young.set(u.one, .74); }); };
  if (stage < 3) order.slice(0, 2).forEach((u, i) => { out.add(u.one); if (i) young.set(u.one, .74); });
  else take(order, Math.max(3, order.length * .18));
  const cy = puffs.reduce((sum, u) => sum + u.y, 0) / (puffs.length || 1);
  take(puffs.sort((a, b) => Math.hypot(a.x - 100, a.y - cy) - Math.hypot(b.x - 100, b.y - cy)), puffs.length * .34);
  if (!order.length) strands.sort((a, b) => Math.abs(a.x - 100) - Math.abs(b.x - 100));
  take(strands, strands.length * .5);
  if (stage > 5) blooms.slice(0, Math.ceil(blooms.length * (stage - 5) / 4)).forEach(u => { out.add(u.one); if (u.stem) out.add(u.stem); if (stage < 8 && u.leaf === u.one) young.set(u.one, stage === 6 ? .72 : .86); });
  const hang = new Set(strands.map(u => u.one)), body = new Set(order.filter(u => !BLOOM.test(u.leaf.innerHTML.match(/url\([^)]*\)/)?.[0] || '')).map(u => u.one));
  for (const one of kids) {
    if (!out.has(one)) { one.remove(); continue; }
    const own = one.getAttribute('transform') || '', fresh = young.get(one), spot = one.matches('.pl-leaf') && digits(one.style.transformOrigin || ''), small = hang.has(one) ? (fresh || 1) * (.5 + .5 * part(stage)) : fresh;
    const own_ = !small || small === 1 ? own : spot?.length > 1 ? `translate(${spot[0]} ${spot[1]}) scale(${small.toFixed(3)}) translate(${-spot[0]} ${-spot[1]}) ${own}` : `${own} scale(${small})`;
    const size = hang.has(one) ? 1 : cy > 125 && puffs.some(u => u.one === one) ? Math.max(.86, k) : k;
    one.setAttribute('transform', size === 1 ? own_ : `translate(100 149) scale(${size}) translate(-100 -149) ${own_}`);
    for (const e of [one, ...one.querySelectorAll('.pl-leaf')]) { const z = e.style?.getPropertyValue('--z'); if (z) e.style.setProperty('--z', (z * size).toFixed(2)); }
    if (one.tagName === 'path') one.setAttribute('stroke-width', (one.getAttribute('stroke-width') * k ** .8).toFixed(2));
    if (stage < 6 && body.has(one)) for (const g of [...one.querySelectorAll('.pl-leaf > g')]) if (BLOOM.test(g.innerHTML)) g.remove();
  }
  return root.innerHTML;
}

/** Первые два уровня: росток с листом своего вида, чтобы растения различались сразу. */
function sprout(unit, spare, stage) {
  let leaf, rooted = false, color = '#a4d354', wide = 1;
  if (unit) { leaf = unit.leaf.cloneNode(true); rooted = !unit.stem && unit.y > 128; if (unit.stem) color = unit.stem.getAttribute('stroke'); if (rooted && leaf.querySelector(':scope > [data-bent]') && leaf.children.length < 6) wide = 1.35;
    const tone = leaf.innerHTML.match(/url\([^)]*\)/)?.[0] || ''; if (!BLOOM.test(tone)) for (const g of leaf.querySelectorAll(':scope > g')) if (BLOOM.test(g.innerHTML)) g.remove(); }
  else {
    const piece = [...spare.leaf.querySelectorAll('g')].find(g => g.querySelector(':scope > path')) , beads = [[0, -14, 13], [-13, -36, 11], [10, -52, 9]];
    leaf = spare.leaf.cloneNode(false); leaf.setAttribute('style', '--side:1;--n:1');
    leaf.innerHTML = piece ? piece.innerHTML.replace(/ data-d="\d+"/g, '') : '';
    if (!piece) { const fill = spare.leaf.querySelector('circle').getAttribute('fill'), n = stage === 1 ? 3 : 5; return `<path data-ink="1" d="M100 150Q95 134 102 ${stage === 1 ? 118 : 100}" fill="none" stroke="#a8c76a" stroke-width="2" stroke-linecap="round"/>` + Array.from({ length: n }, (_, i) => `<g class="pl-leaf" style="--side:.3;--n:${i};--z:${i % 2 * 4};transform-origin:100px 149px"><circle data-ball="1" cx="${100 + (i % 2 ? 7 : -5)}" cy="${140 - i * 9}" r="${7 - i * .5}" fill="${fill}"/></g>`).join(''); }
  }
  const long = reach(leaf), list = stage === 1 ? [[101, 127, 7, 40]] : [[91, 121, -34, 42], [110, 112, 27, 35]];
  return list.map(([x, y, angle, size], i) => {
    const copy = leaf.cloneNode(true); copy.style.setProperty('--n', 1 + i * 3); copy.style.setProperty('--side', angle < 0 ? -.8 : .8); copy.style.removeProperty('--z'); copy.style.removeProperty('--lean');
    const k = (rooted ? Math.min(size * 1.45, long * unit.size * (stage === 1 ? .68 : .66)) : size) / long;
    return rooted ? `<g transform="translate(${100 + (stage === 1 ? 0 : angle * .12)} 150) rotate(${angle * .7}) scale(${(k * wide).toFixed(3)} ${k.toFixed(3)})">${copy.outerHTML}</g>`
      : `<path d="M100 150Q${100 + (x - 100) * .1} ${y + 12} ${x} ${y}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/><g transform="translate(${x} ${y}) rotate(${angle}) scale(${k.toFixed(3)})">${copy.outerHTML}</g>`;
  }).join('');
}
