/* Виды списков: обычный, «Продукты» (каталог плитками) и «Сборы» (поездка + ИИ).
   Вид списка сервер не хранит — продукты узнаются по названию («Продукты», «Продукты · Дача»),
   сборы — по заметке с полем packing. */
import { catalogUnit, quantity, quantityLabel } from './glow-grocery-quantity.mjs';
import { groceryArt } from './glow-grocery-art.mjs';
import PackingCore from './packing-core.mjs';
import { getModuleHost } from './runtime-session.js';
import { libraryLease, newId, record, rowId, saveRecord } from './glow-library-store.mjs';

export { PackingCore };
export const groceryTitle = /^(продукты|покупки|список покупок)(\s*[·•:—–-].*)?$|^для .+ · \d+ порц\.$/i;
export const isGroceryTitle = title => groceryTitle.test(String(title || '').trim());

/* ── каталог продуктов: свои разделы и названия ── */
Object.assign(LG, {
  spice: LI('<path d="M9 3.5h6v3H9zM8 6.5h8l1 3v10a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 19.5v-10Z"/><path d="M10 13h4M10 16h4"/>'),
  frozen: LI('<path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/><path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>'),
  sweet: LI('<circle cx="12" cy="12" r="4.5"/><path d="M7.5 12 3.5 9v6ZM16.5 12l4-3v6Z"/>'),
  care: LI('<rect x="7" y="7" width="10" height="13.5" rx="3"/><path d="M10 7V4h4v3M12 11v5M9.5 13.5h5"/>'),
  pet: LI('<circle cx="7" cy="10" r="1.6"/><circle cx="10.5" cy="6.5" r="1.6"/><circle cx="14.5" cy="6.5" r="1.6"/><circle cx="18" cy="10" r="1.6"/><path d="M8 17c0-3 2-5 4.5-5S17 14 17 17c0 2-2 2.5-4.5 1.5C10 19.5 8 19 8 17Z"/>'),
  shoe: LI('<path d="M4 16.5V8h5l1.5 3 7 2a3 3 0 0 1 2.5 3v.5Z"/><path d="M4 19.5h16M10.5 11l-1 2.5M13 12l-1 2.5"/>'),
  drop: LI('<path d="M12 3.5c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11Z"/>'),
  aid: LI('<rect x="4" y="7" width="16" height="13" rx="3"/><path d="M9 7V5h6v2M12 10.5v6M9 13.5h6"/>'),
  plane: LI('<path d="M10.5 13.5 4 11l1.5-1.5 6 .5 4-4.5a1.8 1.8 0 0 1 2.5 2.5l-4.5 4 .5 6L12.5 19.5 10 13"/>'),
  heart: LI('<path d="M12 19.5s-7.5-4.5-7.5-10A4 4 0 0 1 12 7.5a4 4 0 0 1 7.5 2c0 5.5-7.5 10-7.5 10Z"/>'),
  cal: LI('<rect x="4" y="5.5" width="16" height="15" rx="3"/><path d="M8 3.5v4M16 3.5v4M4 10.5h16"/>'),
  done2: LI('<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.2 2.4 2.4 4.8-5"/>'),
});
export const GSECTIONS = [['veg', 'Овощи и фрукты'], ['bread', 'Хлеб и выпечка'], ['milk', 'Молочное и яйца'], ['meat', 'Мясо и рыба'],
  ['dry', 'Крупы и макароны'], ['spice', 'Соусы и специи'], ['frozen', 'Готовое и заморозка'], ['sweet', 'Сладкое и снеки'],
  ['drink', 'Напитки'], ['home', 'Для дома'], ['care', 'Уход и аптека'], ['pet', 'Питомцам'], ['misc', 'Другое']];
const productIcons = new Map();
CATALOG.splice(0, CATALOG.length, ...Object.entries(groceryArt).flatMap(([cat, products]) =>
  products.map(([name, silhouette, detail]) => {
    productIcons.set(name, `<svg class="grocery-icon" aria-hidden="true" viewBox="0 0 26 26" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(1 1)"><path class="gi-outline" d="${silhouette}"/><path class="gi-detail" d="${detail}"/></g></svg>`);
    return [name, cat, catalogUnit(name, cat)];
  })));
GCAT.splice(0, GCAT.length, ...GSECTIONS);
const stem = value => norm(value).replace(/[^a-zа-я0-9 ]/g, '').trim();
const entriesByStem = new Map(CATALOG.map(entry => [stem(entry[0]), entry]));
const longestNames = [...entriesByStem].sort((a, b) => b[1][0].length - a[1][0].length);
function catalogEntry(name) {
  const key = stem(name);
  if (!key) return null;
  const exact = entriesByStem.get(key);
  if (exact) return exact;
  for (const [known, entry] of longestNames) {
    if (key.startsWith(known + ' ') || known.startsWith(key + ' ') ||
        (known.length > 4 && key.slice(0, known.length - 1) === known.slice(0, -1))) return entry;
  }
  return null;
}
export const groceryUnitOf = name => catalogEntry(name)?.[2] || 'шт';
const defaultQuantity = name => {
  const { value, base } = quantity('', groceryUnitOf(name));
  return quantityLabel(value, base);
};
export const groceryCatOf = name => catalogEntry(name)?.[1] || 'misc';
export function pictureOf(name, cat) {
  return productIcons.get(name) || productIcons.get(catalogEntry(name)?.[0])
    || `<span class="tg" aria-hidden="true">${LG[cat] || LG.misc}</span>`;
}

/* ── разделы сборов ── */
const packGlyph = { documents: 'docs', tech: 'tech', clothes: 'wear', shoes: 'shoe', hygiene: 'drop', medicines: 'aid', road: 'plane',
  personal: 'heart', before: 'cal', final: 'done2' };
export const PACK_SECTIONS = PackingCore.PACKING_SECTIONS.map(section => [section.id, section.label, LG[packGlyph[section.id]] || LG.misc]);

const style = document.createElement('style');
style.textContent = `
  .ggrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:2px 2px 8px}
  .gt .grocery-icon,#lsug .ltile .grocery-icon{width:28px;height:28px;flex:none;overflow:visible;filter:drop-shadow(0 0 3px rgba(255,155,68,.23))}
  .grocery-icon .gi-outline{stroke:#fff0df;stroke-width:1.45;fill:rgba(255,155,68,.085)}
  .grocery-icon .gi-detail{stroke:#ffad62;stroke-width:1.37}
  .gt.off .grocery-icon{filter:none}
  .gchips-frame{position:relative;margin:0 -8px}
  .gchips-frame .gchips{position:relative;margin:0;padding:2px 10px 10px}
  .gchips .chip{height:34px;padding:0 13px;font-size:13px}
  /* Like the cast strip: fade the actual ink and plate. Android disables CSS masks. */
  .gchips .chip.gchip-edge{
    --left-stop:calc(var(--strip-scroll) - var(--chip-left));
    --right-stop:calc(var(--left-stop) + var(--strip-width));
    --fade-zone:min(56px, calc(var(--strip-width) / 2));
    --ink:var(--muted);--fill:rgba(255,255,255,.055);--rim:rgba(255,255,255,.09);
    --ink-layer:linear-gradient(90deg,transparent var(--left-stop),var(--ink) calc(var(--left-stop) + var(--fade-zone)),var(--ink) calc(var(--right-stop) - var(--fade-zone)),transparent var(--right-stop));
    --fill-layer:linear-gradient(90deg,transparent var(--left-stop),var(--fill) calc(var(--left-stop) + var(--fade-zone)),var(--fill) calc(var(--right-stop) - var(--fade-zone)),transparent var(--right-stop));
    --rim-layer:linear-gradient(90deg,transparent var(--left-stop),var(--rim) calc(var(--left-stop) + var(--fade-zone)),var(--rim) calc(var(--right-stop) - var(--fade-zone)),transparent var(--right-stop));
    color:transparent;box-shadow:none;border-color:transparent;
    background:var(--ink-layer),var(--rim-layer) center top / 100% 1px no-repeat,var(--fill-layer);
    -webkit-background-clip:text,border-box,border-box;background-clip:text,border-box,border-box;
    transition:transform .15s ease}
  .gchips .chip.gchip-edge.on{--ink:var(--text);--fill:rgba(255,255,255,.14);--rim:var(--a4)}
  .lfocus[hidden]{display:none}
  .lnote{display:block;margin:0 0 14px;padding-top:5px;font-size:12.5px;font-weight:500;line-height:1.4;color:var(--faint);white-space:normal}
  .lrow.pkrow{align-items:center}
  .lrow.pkrow .ltw{padding:2px 0}
  /* спрятанный поиск фильмов не выглядывает над выезжающей клавиатурой */
  #fsheet:not(.on){visibility:hidden}
  /* окна списков — стекло с размытием, а не чёрная плашка */
  #phone .glass.addsheet:has(.lsheet){background-color:color-mix(in srgb,var(--plate,#0c0c10) 50%,transparent);
    background-image:linear-gradient(160deg,rgba(255,255,255,.11),rgba(255,255,255,.025) 42%,transparent 70%);
    -webkit-backdrop-filter:blur(30px) saturate(1.6)!important;backdrop-filter:blur(30px) saturate(1.6)!important}
  #syscrim:has(+ #sySheet .lsheet){background:rgba(0,0,0,.16)}
  .addsheet:has(.lsheet) .glass:not(.btn){background:rgba(255,255,255,.06)}
  .lrow.pkrow .ltw{min-width:0;display:block}
  .lrow.pkrow .lt{white-space:normal;overflow:visible;text-overflow:clip;padding-bottom:10px;line-height:1.3}
  .lrow.pkrow .lt:has(+.lnote){padding-bottom:0}
  /* строка ввода: плотное стекло, чтобы список под ней не просвечивал */
  #lbar{background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.02)),rgba(16,12,20,.9);backdrop-filter:blur(26px) saturate(150%);-webkit-backdrop-filter:blur(26px) saturate(150%)}
  html[data-glow-release] #phone.list-ime{overflow:clip}
  html[data-glow-release] #phone.list-ime #env{height:var(--list-frame-height);bottom:auto}
  #phone.list-ime.listing{--list-ime-inset:max(0px,calc(100% - var(--list-visible-bottom,100%)))}
  #phone.list-ime.listing #lbar{bottom:calc(16px + var(--list-ime-inset));transform:none;transition:none}
  #phone.list-ime.listing .screen[data-s="list"]{padding-bottom:calc(120px + max(0px,100dvh - var(--list-visible-bottom,100dvh)))}
  #lbody:has(.gbuy){position:relative;overflow-anchor:none}
  /* A shelf can be taller than the display. Keep its material static as individual tiles move. */
  .grocery-panel{position:relative;background:linear-gradient(155deg,rgba(37,38,50,.72),rgba(17,20,30,.64));
    box-shadow:inset 0 0 0 1px rgba(255,255,255,.14),inset 0 1px 0 rgba(255,255,255,.10)}
  #phone.listing #lbar{backdrop-filter:none;-webkit-backdrop-filter:none;
    background:linear-gradient(160deg,rgba(43,38,44,.97),rgba(22,20,25,.98))}
  #phone.listing.list-ime #lbar{transform:translate3d(0,var(--grocery-ime-shift,0px),0)}
  /* Keep the three shelves rasterized while Android composites a moving tile. */
  #phone.grocery-list.listing .grocery-panel{contain:layout paint;will-change:transform}
  .grocery-panel .gt.on,#lbody>.g-transfer.on{box-shadow:inset 0 1px 0 rgba(255,255,255,.32),0 2px 5px color-mix(in srgb,var(--a3) 20%,transparent)}
  #lbody>.g-transfer .grocery-icon{filter:none}
  #phone .glass.grocery-quantity{position:absolute;left:50%;transform:translateX(-50%);z-index:1000;pointer-events:none;user-select:none;
    display:grid;justify-items:stretch;gap:4px;padding:9px 10px 8px;border-radius:21px;width:164px;max-width:86%;box-sizing:border-box;
    background-color:color-mix(in srgb,var(--plate,#181821) 78%,transparent);color:var(--fg);text-align:center}
  .grocery-quantity .gq-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:650;color:var(--muted)}
  .gq-wheel{height:79px;position:relative;overflow:hidden;font-variant-numeric:tabular-nums}
  .gq-wheel::before{content:'';position:absolute;inset:50% 0 auto;height:30px;transform:translateY(-50%);border-radius:9px;
    background:rgba(255,255,255,.09);box-shadow:inset 0 1px rgba(255,255,255,.14),inset 0 -1px rgba(255,255,255,.09)}
  .gq-wheel>*{position:absolute;top:calc(50% - 15px);left:0;width:100%;height:30px;
    font-family:inherit;font-size:21px;line-height:30px;font-weight:650;font-style:normal;white-space:nowrap}
  .gq-gears{position:relative;isolation:isolate;display:flex;align-items:center;height:29px;padding:2px;border-radius:10px;
    background:rgba(0,0,0,.25);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
  .gq-gears::before{content:'';position:absolute;z-index:-1;left:2px;top:2px;bottom:2px;width:calc(50% - 2px);border-radius:8px;
    background:linear-gradient(155deg,rgba(255,255,255,.22),rgba(255,255,255,.10));box-shadow:inset 0 1px rgba(255,255,255,.32);
    transition:transform .14s ease-out}
  .gq-gears b{flex:1;font-size:15px;line-height:1;color:var(--muted);font-variant-numeric:tabular-nums}
  [data-side=right]>.gq-gears{flex-direction:row-reverse}
  [data-side=left][data-mode=coarse]>.gq-gears::before,[data-side=right][data-mode=fine]>.gq-gears::before{transform:translateX(100%)}
  [data-mode=fine]>.gq-gears b:first-child{color:var(--fg)}
  [data-mode=coarse]>.gq-gears b:last-child{color:#18131a}
  [data-mode=coarse]>.gq-gears::before{background:linear-gradient(120deg,var(--a4),var(--a3));box-shadow:0 0 9px color-mix(in srgb,var(--a3) 35%,transparent)}
  [data-mode=coarse]>.gq-wheel::before{background:color-mix(in srgb,var(--a4) 14%,transparent)}
  .grocery-quantity small{font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}
  .gq-weight{display:grid;grid-template-columns:1fr 1fr;gap:4px}
  .gq-weight b{display:block;font-size:12px;color:var(--muted)}
  [data-column=kg] .gq-kg b,[data-column=g] .gq-grams b{color:var(--a4)}
  [data-column=kg] .gq-kg .gq-wheel::before,[data-column=g] .gq-grams .gq-wheel::before{
    background:color-mix(in srgb,var(--a4) 16%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--a4) 40%,transparent)}
  .gq-status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  .gq-calm .gq-gears::before{transition:none}
  #lbody .gt small[hidden]{display:none}
  #lbody .gt{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
  .grocery-panel .gt{transition:color .16s,opacity .16s}
  .grocery-panel .grocery-icon{filter:none}
  #lbody>.g-transfer{position:absolute;z-index:4;pointer-events:none;margin:0;will-change:transform}
  #lbody .gt{-webkit-tap-highlight-color:transparent}
  @media(pointer:coarse){#lin{font-size:16px}}
  #lsug .ltile{width:72px;height:76px;gap:5px;font-size:11.5px;line-height:1.15;text-align:center;padding:4px}
  #lsug .ltile span:last-of-type{max-width:100%;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
  #lsug .ltile.new{color:var(--a4)}
  #lsug .ltile.new svg{width:22px;height:22px}
  /* «Купить» по отделам магазина */
  .gbuy{display:grid;gap:4px}
  .gsl{display:flex;align-items:center;gap:7px;padding:6px 6px 6px;font-size:11.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--faint)}
  .gsl svg{width:15px;height:15px;color:var(--a4)}
  .gsl em{margin-left:auto;font-style:normal;font-variant-numeric:tabular-nums}
  .gempty[hidden]{display:none}
  .ggrid:empty{display:none}
  .gempty{margin:0;padding:4px 10px 12px;font-size:13px;color:var(--faint)}
  .lgrp[hidden]{display:none}
  .gt{position:relative;min-width:0;height:84px;padding:6px 3px;border-radius:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;
    font:600 11.5px/1.15 Manrope,sans-serif;color:rgba(255,255,255,.86);text-align:center;background:rgba(255,255,255,.05);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.1),inset 0 0 0 1px rgba(255,255,255,.05);
    transition:background .35s var(--ease),box-shadow .35s var(--ease),color .3s,opacity .3s;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
  .gt b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%;font-weight:700;overflow-wrap:anywhere}
  .gt small{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;font-weight:700;color:var(--a4)}
  .gt small:empty{display:none}
  .gt .tg svg{width:26px;height:26px;color:#fff;filter:drop-shadow(0 0 6px var(--a3))}
  .gt.on{color:#fff;background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,.03)),radial-gradient(120% 95% at 50% 120%,color-mix(in srgb,var(--a3) 75%,transparent),transparent 75%);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.32),0 8px 22px color-mix(in srgb,var(--a3) 22%,transparent)}
  .gt.off{opacity:.6}
  .gt.off .tg svg{filter:none;color:var(--muted)}
  .gt:active{transform:scale(.94)}
  .gsec>summary{list-style:none;cursor:pointer}
  .gsec>summary::-webkit-details-marker{display:none}
  .gsec>summary .gchev{width:20px;height:20px;color:var(--faint);transition:transform .35s var(--ease)}
  .gsec[open]>summary .gchev{transform:rotate(180deg)}
  .lgh em{font-style:normal;font-size:12.5px;font-weight:700;color:var(--faint);font-variant-numeric:tabular-nums}
  .pkadd{width:32px;height:32px;border-radius:11px;display:grid;place-items:center;color:var(--muted)}
  .pkadd svg{width:17px;height:17px}
  .pkadd.on{color:var(--a4);background:rgba(255,255,255,.07)}
  .pkrem{height:34px;margin-right:auto}
  .pktrip{border-radius:26px;padding:14px 16px;display:grid;gap:10px}
  .pktrip .pkd{display:flex;flex-wrap:wrap;gap:6px}
  .pktrip .pill{display:inline-flex;align-items:center;gap:5px}
  .pktrip .pka{display:flex;gap:8px;flex-wrap:wrap}
  .pktrip .pka .btn{flex:1 1 0;min-width:0;padding-inline:10px}
  .pktrip .pill svg{width:14px;height:14px;flex:none;color:var(--a4)}
  .qchip.pkq.empty{opacity:0}
  .pkst{display:flex;align-items:center;gap:10px;font-size:13.5px;color:var(--muted)}
  .pkst.err{color:#ffb4a8}
  .pkst button{margin-left:auto;font-weight:700;color:var(--a4)}
  .pkspin{width:16px;height:16px;flex:none;border-radius:50%;border:2px solid color-mix(in srgb,var(--a3) 35%,transparent);border-top-color:var(--a4);animation:pkspin .9s linear infinite}
  @keyframes pkspin{to{transform:rotate(360deg)}}
  .pkempty{display:grid;gap:12px;justify-items:center;text-align:center;padding:22px 18px;border-radius:26px;color:var(--muted);font-size:14px}
  .pkredo{justify-self:center;display:inline-flex;align-items:center;gap:6px;padding:10px 14px;font-weight:700;color:var(--a4)}
  .pkredo svg{width:16px;height:16px}
  .lkind{width:100%;margin-bottom:12px}
  .lkind button{display:flex;align-items:center;justify-content:center;gap:6px;height:40px;padding:0 6px}
  .lkind button svg{width:16px;height:16px;flex:none}
  .lkind button.on svg{color:var(--a4)}
  .pkch{flex-wrap:wrap;overflow:visible;margin:0;padding:0}
  .pkform{gap:0}
  .pkform>.syq+.list,.pkform>.list+.sylab{margin-top:8px}
  .pkform .sylab{margin:16px 4px 8px}
  .pkform .seg{width:100%}
  .pkform .seg button{padding:0 4px;font-size:13px}
  .pkform .pkspecial{margin-top:16px}
  .pkform .pkspecial textarea{resize:none;min-height:42px;padding:0}
  .pklist{padding:2px 4px}
  .pklist .syrow.in{min-height:50px;padding:6px 10px}
  .pklist .syrow.in+.syrow.in{box-shadow:0 -1px 0 rgba(255,255,255,.05)}
  .pklist .sstep b{min-width:84px;font-size:13.5px}
  .pkdate input{flex:none;width:auto;min-width:0;max-width:60%;height:38px;padding:0 10px;border:0;border-radius:12px;color:var(--text);
    background:rgba(255,255,255,.05);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);font:700 14px Manrope,sans-serif;text-align:right;color-scheme:dark}
  .pkform .mact{position:static;margin:16px 0 0;padding:0;background:none}
  .pkerr{margin:10px 4px 0;font-size:13px;color:#ffb4a8}
  .pkerr:empty{display:none}
  .pknote{margin:10px 6px 0;font-size:12px;line-height:1.4;color:var(--faint)}
  .pkmem{display:grid;gap:6px}
  .pkmem .row{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:18px}
  .pkmem .row span{flex:1;min-width:0}
  .pkmem .row small{display:block;color:var(--faint);font-size:12px}
  .pkmem .row button{font-weight:700;color:var(--muted)}
  @media (prefers-reduced-motion:reduce){.pkspin{animation:none}.gt,.gsec>summary .gchev{transition:none}}
`;
document.head.append(style);

/* ── «Продукты»: плитки ── */
const chevron = LI('<path d="m6 9 6 6 6-6"/>');
export const itemQuantityText = x => x.spec || defaultQuantity(x.t);
const quantityHelp = 'Удерживайте и ведите вверх или вниз. Для веса слева килограммы, справа граммы. Для других единиц на середине экрана меняется шаг. Стрелки меняют граммы или единицы, с Shift — килограммы или крупный шаг.';
export const tileHTML = x => `<button class="gt ${x.done ? 'off' : 'on'}" data-gi="${x.id}" aria-description="${quantityHelp}" aria-label="${x.done ? 'Снова купить' : 'Куплено'}: ${esc2(x.t)}${x.spec ? ', ' + esc2(x.spec) : ''}">${pictureOf(x.t, x.cat)}<b>${esc2(x.t)}</b><small>${esc2(itemQuantityText(x))}</small></button>`;
const catTile = (name, cat, item) => `<button class="gt${item ? ' on' : ''}" data-gc="${esc2(name)}" aria-label="${esc2(name)}" aria-description="${quantityHelp}" aria-pressed="${!!item}">${pictureOf(name, cat)}<b>${esc2(name)}</b><small${item ? '' : ' hidden'}>${item ? esc2(itemQuantityText(item)) : ''}</small></button>`;
let catalogSection = 'veg';
export const recentOrder = items => items.filter(x => x.done).sort((a, b) => (b.item.doneAt || 0) - (a.item.doneAt || 0));
export const catalogTiles = (L, cat = catalogSection) => {
  const has = new Map(L.items.filter(x => !x.done).map(x => [norm(x.t), x]));
  return CATALOG.filter(([, c]) => c === cat).map(([n]) => catTile(n, cat, has.get(norm(n)))).join('');
};

// Отделы идут в порядке обхода магазина: овощи у входа, бытовое и аптека в конце.
export const shelfHTML = (cat, tiles = '') => `<div class="gshelf" data-shelf="${cat}"><div class="gsl">${LG[cat] || LG.misc}<span>${esc2(GSECTIONS.find(([id]) => id === cat)?.[1] || 'Другое')}</span></div>
  <div class="ggrid" data-grid="buy" data-cat="${cat}">${tiles}</div></div>`;
export function buyGrid(body, cat) {
  const box = $('[data-g="buy"] .gbuy', body);
  let shelf = $(`[data-shelf="${cat}"]`, box);
  if (!shelf) {
    const tpl = document.createElement('template');
    tpl.innerHTML = shelfHTML(cat).trim();
    shelf = tpl.content.firstElementChild;
    const order = GSECTIONS.map(([id]) => id);
    const next = $$('[data-shelf]', box).find(node => order.indexOf(node.dataset.shelf) > order.indexOf(cat));
    if (next) next.before(shelf); else box.append(shelf);
  }
  return $('.ggrid', shelf);
}
export function tidyBuy(body) {
  const card = $('[data-g="buy"]', body);
  if (!card) return;
  for (const shelf of $$('[data-shelf]', card)) if (!$('[data-gi]', shelf)) shelf.remove();
  $('.gempty', card).hidden = !!$('[data-gi]', card);
}

export function groceryBody(L) {
  const active = L.items.filter(x => !x.done);
  const recent = recentOrder(L.items).slice(0, 24);
  const shelves = GSECTIONS.map(([cat]) => [cat, active.filter(x => x.cat === cat)]).filter(([, rows]) => rows.length);
  return `<div class="grocery-panel lgrp" data-g="buy"><div class="lgh"><b>Купить</b><em data-cnt>${active.length || ''}</em></div>
      <div class="gbuy">${shelves.map(([cat, rows]) => shelfHTML(cat, rows.map(tileHTML).join(''))).join('')}</div>
      <p class="gempty" ${active.length ? 'hidden' : ''}>Пока пусто — нажми на продукт в каталоге</p></div>
    <div class="grocery-panel lgrp dg" data-g="recent" ${recent.length ? '' : 'hidden'}><div class="lgh"><b>Недавние</b><button class="lclear" data-clear>Убрать</button></div>
      <div class="ggrid" data-grid="recent">${recent.map(tileHTML).join('')}</div></div>
    <div class="grocery-panel lgrp gcatalog"><div class="lgh"><b>Каталог</b></div>
      <div class="gchips-frame"><div class="chips gchips" role="tablist" aria-label="Разделы каталога">${GSECTIONS.filter(([cat]) => cat !== 'misc').map(([cat, name]) =>
        `<button class="chip${cat === catalogSection ? ' on' : ''}" type="button" role="tab" aria-selected="${cat === catalogSection}" data-gsec="${cat}">${name}</button>`).join('')}</div></div>
      <div class="ggrid" data-grid="catalog">${catalogTiles(L)}</div></div>`;
}
export function bindCatalogFade(strip) {
  let chips = [], width = 0;
  const scroll = () => {
    const start = strip.scrollLeft;
    strip.style.setProperty('--strip-scroll', start + 'px');
    for (const { chip, left, right } of chips) {
      chip.classList.toggle('gchip-edge', left < start + 56 || right > start + width - 56);
    }
  };
  const measure = () => {
    width = strip.clientWidth;
    if (!width) return;
    chips = Array.from(strip.children, chip => {
      const left = chip.offsetLeft;
      return { chip, left, right: left + chip.offsetWidth };
    });
    strip.style.setProperty('--strip-width', width + 'px');
    for (const { chip, left } of chips) chip.style.setProperty('--chip-left', left + 'px');
    scroll();
  };
  const size = new ResizeObserver(measure);
  size.observe(strip);
  for (const chip of strip.children) size.observe(chip);
  measure();
  strip.addEventListener('scroll', scroll, { passive: true });
  return () => {
    size.disconnect();
    strip.removeEventListener('scroll', scroll);
  };
}
export function showCatalog(body, L, cat) {
  catalogSection = cat;
  for (const chip of $$('[data-gsec]', body)) { const on = chip.dataset.gsec === cat; chip.classList.toggle('on', on); chip.setAttribute('aria-selected', on); }
  const grid = $('[data-grid="catalog"]', body);
  grid.innerHTML = catalogTiles(L, cat);

  const chip = $(`[data-gsec="${cat}"]`, body);
  if (chip) {
    const strip = chip.parentElement;
    const offset = chip.getBoundingClientRect().left - strip.getBoundingClientRect().left;
    strip.scrollBy({ left: offset - (strip.clientWidth - chip.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  }
}

/* ── обычный список и сборы: группы строк ── */
const plural = (n, one, few, many) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? one : m >= 2 && m <= 4 && (h < 12 || h > 14) ? few : many; };
export function groupKey(L, x) { return x.done ? 'done' : L.packing ? x.cat : 'all'; }
export function groupOrder(L) { return [...(L.packing ? PACK_SECTIONS.map(([id]) => id) : ['all']), 'done']; }
export function groupShell(L, key, rows = '', anim = '') {
  if (key === 'done') return `<div class="glass lgrp dg${anim}" data-g="done"><div class="lgh"><b>${doneLabel(L)}</b><button class="lclear" data-clear>Убрать</button></div>${rows}</div>`;
  if (!L.packing) return `<div class="glass lgrp${anim}" data-g="${key}">${rows}</div>`;
  const [, label, glyph] = PACK_SECTIONS.find(([id]) => id === key) || [key, 'Разное', LG.misc];
  return `<div class="glass lgrp${anim}" data-g="${key}"><div class="lgh"><span class="gic">${glyph}</span><b>${label}</b><em data-cnt></em>
    <button class="pkadd" data-pkadd="${key}" aria-label="Добавить в «${label}»">${ic.plus}</button></div>${rows}</div>`;
}
export function rowHTML(L, x) {
  let html = lrow(L, x);
  if (!L.packing) return html;
  const q = x.q || 1;
  html = html.replace(/<button class="qchip[^>]*>[^<]*<\/button>/, `<button class="qchip pkq${q > 1 ? '' : ' empty'}" data-q aria-label="Количество: ${q}">${q > 1 ? '× ' + q : '＋'}</button>`)
    .replace(/<button data-unit[^>]*>[^<]*<\/button>/, '')
    .replace(/<input class="st-in"[^>]*>/, x.item.source === 'manual' || x.item.edited
      ? `<button class="chip pkrem${x.item.remember ? ' on' : ''}" data-remember aria-pressed="${!!x.item.remember}">Брать всегда</button>` : '');
  const note = [x.group, x.item.note].filter(Boolean).join(' · ');
  html = html.replace('class="lrow', 'class="lrow pkrow');
  return note ? html.replace(/(<span class="lt">[^<]*<\/span>)/, match => `${match}<small class="lnote">${esc2(note)}</small>`) : html;
}
export function rowsBody(L, anim = true) {
  const a = anim ? ' in' : '';
  let html = L.packing ? packingHead(L) : '';
  let j = 0;
  for (const key of groupOrder(L)) {
    const rows = L.items.filter(x => groupKey(L, x) === key);
    if (!rows.length) continue;
    html += groupShell(L, key, rows.map(x => rowHTML(L, x)).join(''), a).replace('<div ', `<div style="animation-delay:${80 + j++ * 60}ms" `);
  }
  if (!L.items.length && !L.packing) html = '<div class="glass empty in">Список пуст</div>';
  return html;
}
export function paintCounts(screen) {
  const L = listById(S.list);
  if (!L?.packing) return;
  for (const em of $$('#lbody [data-g] [data-cnt]', screen)) {
    const key = em.closest('[data-g]').dataset.g;
    const all = L.items.filter(x => x.cat === key);
    const text = all.length ? `${all.filter(x => x.done).length}/${all.length}` : '';
    if (em.textContent !== text) em.textContent = text;
  }
}

/* ── сборы: шапка поездки, состояние ИИ ── */
const transports = [['plane', 'Самолёт'], ['train', 'Поезд'], ['car', 'Машина'], ['other', 'Другое']];
const baggages = [['backpack', 'Рюкзак'], ['cabin', 'Ручная кладь'], ['checked', 'Чемодан']];
const activityNames = [['city', 'Город'], ['beach', 'Море'], ['nature', 'Природа'], ['work', 'Работа']];
const label = (pairs, value) => pairs.find(([v]) => v === value)?.[1] || '';
const dateLabel = value => value ? new Date(value + 'T12:00:00Z').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }) : '';
const jobs = new Map();
const STALE = 90000;
function packDoc(L) { try { return PackingCore.normalizePacking(L.record.packing); } catch { return null; } }
function packStatus(L, doc) {
  const age = Date.now() - Date.parse(doc.generationStartedAt || '');
  const running = jobs.has(L.record.id) || doc.generating && Number.isFinite(age) && age < STALE;
  if (running) return '<div class="pkst" role="status"><span class="pkspin" aria-hidden="true"></span><span>Составляю список под поездку…</span></div>';
  if (doc.generationError || doc.generating) return `<div class="pkst err" role="status"><span>${esc2(doc.generationError || 'Составление прервалось. Прежний список сохранён.')}</span><button type="button" data-pkgen>Повторить</button></div>`;
  if (doc.generatedFor && doc.generatedFor !== PackingCore.packingConfigKey(doc.config)) return '<div class="pkst" role="status"><span>Поездка изменилась</span><button type="button" data-pkgen>Обновить список</button></div>';
  return '';
}
function packingHead(L) {
  const doc = packDoc(L);
  if (!doc) return '<div class="glass empty in">Обнови приложение, чтобы открыть эти сборы</div>';
  const c = doc.config;
  const when = [dateLabel(c.startOn), `${c.days} ${plural(c.days, 'день', 'дня', 'дней')}`].filter(Boolean).join(' · ');
  const pills = [label(transports, c.transport), label(baggages, c.baggage), ...c.activities.map(a => label(activityNames, a)),
    c.laundryEvery ? `стирка раз в ${c.laundryEvery} ${plural(c.laundryEvery, 'день', 'дня', 'дней')}` : 'без стирки'].filter(Boolean);
  const busy = jobs.has(L.record.id);
  return `<div class="glass pktrip in" data-pktrip><div class="pkd"><span class="pill">${LG.plane}${esc2(c.destination || 'Куда — не указано')}</span>${when ? `<span class="pill">${when}</span>` : ''}
      ${pills.map(p => `<span class="pill">${esc2(p)}</span>`).join('')}</div>
    ${packStatus(L, doc)}
    <div class="pka"><button class="btn glass" type="button" data-pktrip-edit>Поездка</button><button class="btn glass" type="button" data-pkmem>Личные вещи</button></div></div>
    ${L.items.length ? '' : `<div class="glass pkempty in"><span>ИИ подберёт вещи под направление, сроки, багаж и планы. Свои пункты можно добавить в любой раздел.</span>
      <button class="btn main" type="button" data-pkgen ${busy ? 'disabled' : ''}>Составить список</button></div>`}`;
}
export function packingTail(L) {
  return L.packing && L.items.length ? `<button class="pkredo" type="button" data-pkgen ${jobs.has(L.record.id) ? 'disabled' : ''}>${LG.done2}Пересобрать с ИИ</button>` : '';
}

const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const packTitle = doc => doc.config.destination ? `Сборы · ${doc.config.destination}`.slice(0, 120) : 'Сборы';
function refreshList(noteId) {
  if (curId() !== 'list' || fromList(S.list) !== noteId) return;
  const screen = $('.screen[data-s="list"]');
  if (!$('#lbody [data-it] .lt[contenteditable="true"], #lbody .st-in:focus', screen)) lFlip(screen);
}
const fromList = id => { try { return decodeURIComponent(id); } catch { return id; } };
async function savePacking(noteId, change) {
  return saveRecord('notes', noteId, target => {
    const next = PackingCore.normalizePacking({ ...change(PackingCore.normalizePacking(target.packing)), hierarchyVersion: 1 });
    target.packing = next;
    target.title = packTitle(next);
    target.description = PackingCore.packingText(next);
  });
}

export async function generatePacking(noteId) {
  if (jobs.has(noteId)) return;
  const lease = libraryLease();
  const current = () => record('notes', noteId)?.packing;
  let doc;
  try {
    doc = PackingCore.normalizePacking(current());
    doc.config = PackingCore.normalizeTrip(doc.config, true);
  } catch (error) {
    toast(error.message || 'Проверь параметры поездки');
    const L = LISTS.find(list => list.record.id === noteId);
    if (L) openTripSheet(L);
    return;
  }
  const requestId = crypto.randomUUID();
  const inputKey = PackingCore.packingConfigKey(doc.config);
  jobs.set(noteId, requestId);
  refreshList(noteId);
  let host;
  try {
    host = await getModuleHost('packing');
    // Личные вещи («Брать всегда») кладутся в список до ИИ, чтобы он их не дублировал.
    try {
      const memory = await host.request('memory', { op: 'list' });
      const imported = PackingCore.importPackingMemory(current(), memory?.items ?? memory ?? []);
      if (imported.items.length !== PackingCore.normalizePacking(current()).items.length) await savePacking(noteId, () => imported);
    } catch { /* без памяти список всё равно составится */ }
    if (lease !== libraryLease()) return;
    await savePacking(noteId, packing => ({ ...packing, requestId, generating: true, generationStartedAt: new Date().toISOString(), generationError: '' }));
    const result = await host.request('generate', { config: doc.config, existingItems: PackingCore.normalizePacking(current()).items });
    if (lease !== libraryLease()) return;
    const latest = PackingCore.normalizePacking(current());
    if (latest.requestId !== requestId || PackingCore.packingConfigKey(latest.config) !== inputKey || result?.inputKey !== inputKey) return;
    const ok = await savePacking(noteId, packing => packing.requestId === requestId
      ? PackingCore.applyPackingPlan(packing, result.plan, inputKey) : packing);
    if (!ok) throw Error('save');
  } catch {
    if (lease === libraryLease() && current()) await savePacking(noteId, packing => packing.requestId === requestId || !packing.requestId
      ? { ...packing, generating: false, generationError: 'Не получилось составить список. Твои пункты сохранены.' } : packing);
  } finally {
    if (jobs.get(noteId) === requestId) jobs.delete(noteId);
    refreshList(noteId);
  }
}

const minus = LI('<path d="M6 12h12"/>');
const dayWord = n => `${n} ${plural(n, 'день', 'дня', 'дней')}`;
const stepText = { days: dayWord, laundryEvery: n => n ? `раз в ${dayWord(n)}` : 'не нужна' };
const stepRange = { days: [1, 60], laundryEvery: [0, 14] };
function tripForm(c, generated, existing) {
  const seg = (field, pairs, value) => { const i = Math.max(0, pairs.findIndex(([v]) => v === value));
    return `<div class="seg" data-field="${field}" role="radiogroup" style="--n:${pairs.length};--i:${i}"><i class="lamp"></i>${pairs.map(([v, l]) =>
      `<button type="button" class="${v === value ? 'on' : ''}" data-v="${v}" role="radio" aria-checked="${v === value}">${l}</button>`).join('')}</div>`; };
  const step = (name, value) => `<span class="sstep" data-step="${name}"><button type="button" data-d="-1" aria-label="Меньше">${minus}</button><b>${stepText[name](value)}</b><button type="button" data-d="1" aria-label="Больше">${ic.plus}</button></span>`;
  return `<form class="glow-record pkform" novalidate>
    <label class="glass syq"><small>Куда</small><input name="destination" maxlength="180" placeholder="Город, страна или маршрут" value="${esc2(c.destination)}" autocomplete="off" enterkeyhint="done"></label>
    <div class="glass list pklist">
      <label class="syrow in pkdate"><span>Выезд</span><input name="startOn" type="date" value="${esc2(c.startOn)}" aria-label="Дата выезда"></label>
      <div class="syrow in"><span>Сколько</span>${step('days', c.days)}</div>
      <div class="syrow in"><span>Стирка</span>${step('laundryEvery', c.laundryEvery)}</div></div>
    <div class="sylab">Дорога</div>${seg('transport', transports, c.transport)}
    <div class="sylab">Багаж</div>${seg('baggage', baggages, c.baggage)}
    <div class="sylab">Планы</div><div class="chips pkch" data-field="activities">${activityNames.map(([v, l]) => { const on = c.activities.includes(v);
      return `<button type="button" class="chip${on ? ' on' : ''}" data-v="${v}" aria-pressed="${on}">${l}</button>`; }).join('')}</div>
    <label class="glass syq pkspecial"><small>Что ещё учесть</small><textarea name="special" rows="1" maxlength="500" placeholder="Погода, занятия, особые вещи">${esc2(c.special)}</textarea></label>
    <p class="pkerr" role="alert"></p>
    <div class="mact"><button class="btn main" type="submit">${generated ? 'Обновить список' : 'Составить список'}</button>${existing ? '<button class="btn glass" type="button" data-trip-save>Сохранить</button>' : ''}</div></form>`;
}
function bindTripForm(form, initial, submit) {
  const picked = { transport: initial.transport, baggage: initial.baggage, activities: [...initial.activities], days: initial.days, laundryEvery: initial.laundryEvery };
  for (const group of $$('[data-field]', form)) group.onclick = event => {
    const button = event.target.closest('[data-v]');
    if (!button) return;
    const field = group.dataset.field, value = button.dataset.v;
    if (field === 'activities') picked.activities = picked.activities.includes(value) ? picked.activities.filter(v => v !== value) : [...picked.activities, value];
    else if (picked[field] === value) return;
    else picked[field] = value;
    const buttons = $$('[data-v]', group);
    buttons.forEach((b, i) => {
      const on = field === 'activities' ? picked.activities.includes(b.dataset.v) : picked[field] === b.dataset.v;
      b.classList.toggle('on', on);
      b.setAttribute(field === 'activities' ? 'aria-pressed' : 'aria-checked', on);
      if (on && field !== 'activities') group.style.setProperty('--i', i);
    });
    navigator.vibrate?.(6);
  };
  for (const box of $$('[data-step]', form)) box.onclick = event => {
    const button = event.target.closest('[data-d]');
    if (!button) return;
    const name = box.dataset.step, [min, max] = stepRange[name];
    const next = Math.min(max, Math.max(min, picked[name] + Number(button.dataset.d)));
    if (next === picked[name]) return;
    picked[name] = next;
    const value = $('b', box);
    value.textContent = stepText[name](next);
    reduce || value.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.19,1,.22,1)' });
    navigator.vibrate?.(5);
  };
  const special = form.elements.special;
  const grow = () => { special.style.height = 'auto'; special.style.height = Math.min(120, special.scrollHeight) + 'px'; };
  special.addEventListener('input', grow);
  requestAnimationFrame(grow);
  form.elements.destination.onkeydown = event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } };
  const read = () => {
    const data = new FormData(form);
    return PackingCore.normalizeTrip({ transport: picked.transport, baggage: picked.baggage, activities: picked.activities, endOn: '',
      destination: String(data.get('destination') || ''), startOn: String(data.get('startOn') || ''), days: String(picked.days),
      laundryEvery: String(picked.laundryEvery), special: String(data.get('special') || '') }, true);
  };
  const run = generate => {
    const error = $('.pkerr', form);
    let config;
    try { config = read(); } catch (e) { error.textContent = e.message; return; }
    error.textContent = '';
    for (const b of $$('.mact button', form)) b.disabled = true;
    Promise.resolve(submit(config, generate)).finally(() => { if (form.isConnected) for (const b of $$('.mact button', form)) b.disabled = false; });
  };
  form.onsubmit = event => { event.preventDefault(); run(true); };
  const save = $('[data-trip-save]', form);
  if (save) save.onclick = () => run(false);
}

export function openTripSheet(L) {
  const doc = packDoc(L);
  if (!doc) return;
  const noteId = L.record.id;
  openSy(`<div class="syh lsheet">Поездка<small>Сборы</small></div>${tripForm(doc.config, !!doc.generatedFor, true)}`, sheet => {
    bindTripForm($('form', sheet), doc.config, async (config, generate) => {
      const ok = await savePacking(noteId, packing => {
        const changed = PackingCore.packingConfigKey(config) !== PackingCore.packingConfigKey(packing.config);
        const next = { ...packing, config };
        if (changed) { next.generating = false; delete next.requestId; delete next.generationError; jobs.delete(noteId); }
        return next;
      });
      if (!ok) { toast('Не удалось сохранить поездку'); return; }
      closeSy();
      refreshList(noteId);
      setHead('list', 0);
      if (generate) void generatePacking(noteId);
    });
  });
}

export function openPackingMemory() {
  openSy('<div class="syh lsheet">Личные вещи<small>Сборы</small></div><div class="pkmem"><div class="glass empty">Загружаю…</div></div>', async sheet => {
    const box = $('.pkmem', sheet);
    let host;
    const paint = rows => {
      if (!box.isConnected) return;
      box.innerHTML = rows.length ? rows.map(row => `<div class="glass row" data-mem="${esc2(row.id)}"><span>${esc2(row.text)}${row.quantity > 1 ? ' × ' + row.quantity : ''}
        <small>${esc2(PackingCore.PACKING_SECTIONS.find(s => s.id === row.section)?.label || '')}</small></span><button type="button" data-forget>Забыть</button></div>`).join('')
        + '<p class="pknote">Эти вещи попадут в каждый новый список сборов. Чтобы добавить вещь, открой её в списке и нажми «Брать всегда».</p>'
        : '<div class="glass empty">Пока пусто. Открой свой пункт в сборах и нажми «Брать всегда».</div>';
    };
    try {
      host = await getModuleHost('packing');
      const answer = await host.request('memory', { op: 'list' });
      paint(PackingCore.normalizePackingMemory(answer?.items ?? answer ?? []));
    } catch { if (box.isConnected) box.innerHTML = '<div class="glass empty">Не удалось загрузить личные вещи</div>'; return; }
    box.onclick = async event => {
      const button = event.target.closest('[data-forget]');
      if (!button) return;
      button.disabled = true;
      try {
        const answer = await host.request('memory', { op: 'forget', id: button.closest('[data-mem]').dataset.mem });
        paint(PackingCore.normalizePackingMemory(answer?.items ?? answer ?? []));
      } catch { button.disabled = false; toast('Не удалось забыть вещь'); }
    };
  });
}

/* ── «+»: выбор вида списка ── */
const kinds = [['plain', 'Обычный'], ['grocery', 'Продукты'], ['travel', 'Сборы']];
export function openNewList() {
  let kind = 'plain';
  const lease = libraryLease();
  const nameForm = () => `<form class="glow-record pkform" data-newname><label class="glass syq"><small>Название</small>
      <input name="title" maxlength="120" autocomplete="off" enterkeyhint="done" placeholder="${kind === 'grocery' ? 'Продукты' : 'Например, ремонт в студии'}"></label>
      <div class="mact"><button class="btn main" type="submit">Создать</button></div></form>`;
  openSy(`<div class="syh lsheet">Новый список</div><div class="seg lkind" role="radiogroup" aria-label="Вид списка" style="--n:3;--i:0"><i class="lamp"></i>${kinds.map(([id, name]) =>
    `<button type="button" class="${id === kind ? 'on' : ''}" data-kind="${id}" role="radio" aria-checked="${id === kind}">${LG[id]}${name}</button>`).join('')}</div>
    <div data-kindbody>${nameForm()}</div>`, sheet => {
    const body = $('[data-kindbody]', sheet);
    const bindName = () => {
      const form = $('form', body);
      form.onsubmit = async event => {
        event.preventDefault();
        if (lease !== libraryLease()) return;
        let title = String(new FormData(form).get('title') || '').trim().replace(/\s+/g, ' ');
        if (kind === 'grocery') title = !title || isGroceryTitle(title) ? title || 'Продукты' : `Продукты · ${title}`;
        if (!title) { kbFocus($('input', form)); return; }
        $('button', form).disabled = true;
        const id = await saveRecord('lists', newId(), target => { target.title = title.slice(0, 200); target.items = []; }, { create: true });
        if (!id) { if (form.isConnected) $('button', form).disabled = false; toast('Не удалось создать список'); return; }
        closeSy();
        S.list = rowId(id);
        go('list');
        setTimeout(() => kbFocus($('#lin')), 560);
      };
    };
    const blank = { destination: '', startOn: today(), endOn: '', days: 7, transport: 'plane', baggage: 'cabin', laundryEvery: 5, activities: ['city'], special: '' };
    const choose = next => {
      kind = next;
      $$('[data-kind]', sheet).forEach((b, i) => { const on = b.dataset.kind === kind; b.classList.toggle('on', on); b.setAttribute('aria-checked', on);
        if (on) $('.lkind', sheet).style.setProperty('--i', i); });
      navigator.vibrate?.(6);
      if (kind === 'travel') {
        body.innerHTML = tripForm(blank, false, false);
        bindTripForm($('form', body), blank, async config => {
          const packing = PackingCore.normalizePacking({ version: 1, id: crypto.randomUUID(), hierarchyVersion: 1, config, items: [], removedKeys: [] });
          const id = await saveRecord('notes', newId(), target => Object.assign(target, {
            title: packTitle(packing), description: PackingCore.packingText(packing), packing, created: today(), items: [], tags: [], versions: [] }), { create: true });
          if (!id) { toast('Не удалось создать сборы'); return; }
          closeSy();
          S.list = rowId(id);
          go('list');
          void generatePacking(id);
        });
      } else { body.innerHTML = nameForm(); bindName(); }
      stagger(body);
    };
    $('.lkind', sheet).onclick = event => { const b = event.target.closest('[data-kind]'); if (b && b.dataset.kind !== kind) choose(b.dataset.kind); };
    bindName();
  });
}
