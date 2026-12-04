import { fromRow, libraryLease, newId, palette, rowId, safeURL, saveRecord, titleOf } from './glow-library-store.mjs';
import { openRecordEditor } from './glow-library-form.mjs';
import { cookSteps } from './recipe-format.mjs';
import { paintLibraryCounter } from './glow-library-counter.mjs';
import { imageLoading, imageShown } from './glow-images.mjs';
import { confirmMore } from './glow-more-ui.mjs';
import { bindQuantityGesture } from './glow-grocery-gesture.mjs';
import { quantity, quantityLabel } from './glow-grocery-quantity.mjs';
import { bindCatalogFade, buyGrid, groceryUnitOf, itemQuantityText, pictureOf, tidyBuy } from './glow-library-kinds.mjs';
import { generatePacking, groceryBody, groceryCatOf, groupKey, groupOrder, groupShell, isGroceryTitle, openNewList, openPackingMemory,
  openTripSheet, packingTail, paintCounts, rowHTML, rowsBody, showCatalog, tileHTML } from './glow-library-kinds.mjs';

const measures = /^(.*?)\s+[—–]\s+(\d+(?:[.,]\d+)?)(?:\s+([^<>]+))?$/u;
const specs = /^(.*?)\s+[—–]\s+(.+)$/u;
const mealTypes = { breakfast: 'b', lunch: 'm', dinner: 'm', salad: 's', dessert: 'd', завтрак: 'b', обед: 'm', ужин: 'm', салат: 's', десерт: 'd' };
const displayItem = (text, quantity, unit) => quantity ? `${text} — ${String(quantity).replace('.', ',')}${unit ? ' ' + unit : ''}` : text;
const groceryCat = groceryCatOf;
const itemsOf = (record, packing) => packing ? record.packing.items : (record.items ||= []);
const capital = text => text ? text[0].toUpperCase() + text.slice(1) : text;
const listId = L => fromRow(L.id);
let shoppingDraft;
let cookingRecipe;

function measure(value) {
  const text = String(value || '').trim();
  const match = text.match(measures);
  return match ? [match[1], Number(match[2].replace(',', '.')), match[3] || ''] : [text, null, ''];
}

export function listModel(record) {
  const packing = !!record.packing;
  const type = packing ? 'travel' : isGroceryTitle(record.title) ? 'grocery' : 'plain';
  const all = itemsOf(record, packing);
  const groups = new Map(packing ? all.filter(item => item.kind === 'group').map(item => [item.id, item.text]) : []);
  return { id: rowId(record.id), t: titleOf(record), type, packing, record, items: all.filter(item => !packing || item.kind !== 'group').map(item => {
    if (packing) return { id: rowId(item.id), t: item.text, q: item.quantity || 1, u: '', unit: '', cat: item.section, done: item.done,
      group: groups.get(item.parentId) || '', item };
    const [t, amount, u] = measure(item.text);
    const spec = type === 'grocery' ? String(item.text || '').trim().match(specs) : null;
    const name = spec ? spec[1] : t;
    return { id: rowId(item.id), t: name, spec: spec?.[2] || '', q: amount, u: esc2(u), unit: u, cat: type === 'grocery' ? groceryCat(name) : 'all', done: item.done,
      sub: item.subtasks?.map(sub => [sub.text, sub.done]), item };
  }) };
}

export function adoptListsAndRecipes(snapshot) {
  const lists = snapshot?.saved.lists || [];
  const notes = snapshot?.notes.filter(row => row.packing) || [];
  LISTS.splice(0, LISTS.length, ...[...lists, ...notes].map(listModel));
  RECIPES.splice(0, RECIPES.length, ...(snapshot?.saved.recipes || []).map(record => ({
    id: rowId(record.id), t: titleOf(record), p: palette, img: safeURL(record.image), m: mealTypes[String(record.meal || '').toLowerCase()] || '',
    min: Number(record.minutes) || 0, dif: ({ easy: 1, medium: 2, hard: 3, легко: 1, средне: 2, сложно: 3 })[record.difficulty] || 0,
    serv: Math.max(1, Number(record.servings) || 2), ing: (record.ingredients || []).map(line => {
      const [t, q, u] = measure(line);
      return [t, q, esc2(u), groceryCat(t), u];
    }),
    steps: cookSteps(record).map(step => [step.text, Math.max(0, step.timer || 0), step.uses]),
    record,
  })));
  if (!snapshot) {
    shoppingDraft = cookingRecipe = null;
    S.have = [];
    S.portions = {};
    S.rhave = {};
    S.lq = '';
    if ($('#cook').classList.contains('on')) {
      $('#cook').classList.remove('on');
      $('#cook').setAttribute('aria-hidden', 'true');
      phone.classList.remove('cooking');
    }
    CK.timers.clear();
  }
}

/* Фото рецепта. Уже показанное фото при перерисовке стоит на месте сразу (без буквы и повторного проявления).
   Новое — проявляется поверх буквы, а буква гаснет одновременно с ним, без тёмного промежутка. */
const imageStyle = document.createElement('style');
imageStyle.textContent = `.rimg>b{transition:opacity .5s}
  .rimg.has-img>b{visibility:visible;opacity:0}
  .rimg.shown img,.rimg.shown>b{transition:none}`;
document.head.append(imageStyle);
rimg = (r, cls = '') => {
  const shown = imageShown(r.img);
  return `<span class="rimg ${cls}${shown ? ' has-img shown' : ''}" style="--p1:${r.p[0]};--p2:${r.p[1]}"><b>${esc2(Array.from(r.t)[0] || '')}</b>
  ${r.img ? `<img src="${esc2(r.img)}" alt="" ${imageLoading(r.img)} referrerpolicy="no-referrer" draggable="false"
    onload="glowImageShown(this)" onerror="glowImageFailed(this)">` : ''}</span>`;
};

const listOverviewBind = bindLists;
bindLists = screen => {
  listOverviewBind(screen);
  $('[data-newlist]', screen).onclick = openNewList;
};

// Список меняется на экране сразу (изменение уже применено к данным экрана), сохранение — следом;
// после ответа сервера список сверяется ещё раз (не сохранилось — пункт возвращается).
// patch(screen) — точечная правка экрана вместо полной перерисовки (без мигания); без него — перерисовка с FLIP.
async function changeList(L, change, fresh, reveal, delay = 0, patch) {
  const id = L.id;
  const pending = saveRecord(L.packing ? 'notes' : 'lists', listId(L), target => {
    const items = itemsOf(target, L.packing);
    change(items, target);
  }, { groceryItems: L.type === 'grocery' });
  const here =() => curId() === 'list' && S.list === id && listById(id);
  const flip = () => {
    if (!here()) return;
    const screen = $('.screen[data-s="list"]');
    lFlip(screen, null, fresh);
    if (reveal) $('[data-it="' + reveal + '"]', screen)?.classList.add('open');
  };
  const apply = () => {
    if (!here()) return;
    if (!patch) { flip(); return; }
    const screen = $('.screen[data-s="list"]');
    if (patch(screen) === false) flip();
    else if (L.type !== 'grocery') { lUpdate(screen); paintCounts(screen); }
  };
  if (delay) setTimeout(apply, delay); else apply();
  const saved = await pending;
  if (!saved) flip();
  return saved;
}

function changeItem(L, item, fn, reveal = true, delay = 0, patch) {
  return changeList(L, items => {
    const target = items.find(row => row.id === item.item.id);
    if (target) fn(target);
  }, null, reveal ? item.id : null, delay, patch);
}

/* ── точечные правки экрана: узлы остаются на месте, переезжают с FLIP ── */
const layoutMotion = new WeakMap();
const transfers = new WeakMap();
function flipAround(body, mutate, movingTile, catalogAnchor) {
  const anchorTop = catalogAnchor?.getBoundingClientRect().top;
  function applyLayout() {
    mutate();
    if (catalogAnchor?.isConnected) {
      const screen = body.closest('.screen');
      screen.scrollTop += catalogAnchor.getBoundingClientRect().top - anchorTop;
    }
  }
  // Adding a new item from a fixed shelf already fades in its destination tile.
  // Moving the other panels here would animate the same scroll correction twice.
  if ((catalogAnchor && !movingTile) || reduce || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    applyLayout();
    return;
  }
  const nodes = $$('[data-it],[data-gi],.lgrp', body);
  const moving = new Set(Array.isArray(movingTile) ? movingTile : [movingTile]);
  const flying = nodes.filter(node => moving.has(node) || transfers.has(node));
  const first = new Map(nodes.map(node => [node, (transfers.get(node)?.ghost || node).getBoundingClientRect()]));
  for (const node of flying) transfers.get(node)?.finish();
  for (const node of nodes) layoutMotion.get(node)?.cancel();
  applyLayout();
  // Read the settled layout before starting any parent transforms.
  const last = new Map(nodes.filter(node => node.isConnected).map(node => [node, node.getBoundingClientRect()]));
  for (const [node, after] of last) {
    const before = first.get(node);
    if (!before.width || !after.width || flying.includes(node)) continue;
    let dx = before.left - after.left, dy = before.top - after.top;
    const parent = node.parentElement.closest('.lgrp');
    if (first.get(parent)?.width && last.has(parent)) {
      dx -= first.get(parent).left - last.get(parent).left;
      dy -= first.get(parent).top - last.get(parent).top;
    }
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    layoutMotion.set(node, node.animate([{ transform: `translate3d(${dx}px,${dy}px,0)` }, { transform: 'none' }],
      { duration: 320, easing: 'cubic-bezier(.24,.7,.24,1)' }));
  }
  for (const tile of flying) animateTransfer(body, tile, first.get(tile), last.get(tile));
}
function animateTransfer(body, movingTile, start, end) {
  if (!end?.width || !start?.width || Math.hypot(end.left - start.left, end.top - start.top) < 1) return;
  // The destination card clips its contents. Carry one visual copy above both cards.
  const origin = body.getBoundingClientRect();
  const ghost = movingTile.cloneNode(true);
  ghost.removeAttribute('data-gi');
  ghost.removeAttribute('aria-label');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  ghost.classList.add('g-transfer');
  Object.assign(ghost.style, { left: end.left - origin.left + 'px', top: end.top - origin.top + 'px',
    width: end.width + 'px', height: end.height + 'px', visibility: 'visible' });
  body.append(ghost);
  movingTile.style.visibility = 'hidden';
  const animation = ghost.animate([
    { transform: `translate3d(${start.left - end.left}px,${start.top - end.top}px,0)` },
    { transform: 'none' }
  ], { duration: 360, easing: 'cubic-bezier(.32,.05,.23,1)' });
  function finish() {
    if (transfers.get(movingTile)?.ghost !== ghost) return;
    transfers.delete(movingTile);
    movingTile.style.removeProperty('visibility');
    ghost.remove();
    animation.cancel();
  }
  transfers.set(movingTile, { ghost, finish });
  animation.onfinish = animation.oncancel = finish;
}
const appear = node => reduce || node.animate([{ opacity: 0, transform: 'translateY(-8px)', filter: 'blur(5px)', background: 'color-mix(in srgb,var(--a3) 30%,transparent)' },
  { opacity: 1, transform: 'none', filter: 'blur(0)', background: 'transparent' }], { duration: 700, easing: 'cubic-bezier(.19,1,.22,1)' });
const pulse = node => reduce || node.animate([{ boxShadow: '0 0 0 0 var(--a3)' }, { boxShadow: '0 0 0 10px transparent' }], { duration: 600, easing: 'cubic-bezier(.19,1,.22,1)' });
const rowNode = (screen, id) => $$('#lbody [data-it]', screen).find(node => node.dataset.it === id);

// Строка обычного списка или сборов ставится в свою группу по порядку данных; пустые группы убираются.
function placeRow(screen, L, row, x) {
  const body = $('#lbody', screen);
  const key = groupKey(L, x);
  let group = $$('.lgrp[data-g]', body).find(node => node.dataset.g === key);
  if (!group) {
    const order = groupOrder(L);
    const later = $$('.lgrp[data-g]', body).find(node => order.indexOf(node.dataset.g) > order.indexOf(key));
    const template = document.createElement('div');
    template.innerHTML = groupShell(L, key);
    group = template.firstElementChild;
    const anchor = later || $('.pkredo', body);
    if (anchor) anchor.before(group); else body.append(group);
    bindGroup(screen, group);
  }
  const index = L.items.findIndex(item => item.id === x.id);
  const next = $$('[data-it]', group).find(node => node !== row && L.items.findIndex(item => item.id === node.dataset.it) > index);
  if (next) next.before(row); else group.append(row);
  $('.empty', body)?.remove();
}
function dropEmptyGroups(screen) {
  for (const group of $$('#lbody .lgrp[data-g]', screen)) if (!$('[data-it]', group) && !$('.ggrid', group)) group.remove();
  const L = listById(S.list);
  if (L && !L.packing && !L.items.length && !$('#lbody .empty', screen)) $('#lbody', screen).insertAdjacentHTML('beforeend', '<div class="glass empty in">Список пуст</div>');
}
function bindGroup(screen, group) {
  const clear = $('[data-clear]', group);
  if (clear) clear.onclick = () => clearDone(screen);
  const add = $('[data-pkadd]', group);
  if (add) add.onclick = () => {
    const section = add.dataset.pkadd;
    packSection = packSection === section ? '' : section;
    for (const b of $$('#lbody [data-pkadd]', screen)) b.classList.toggle('on', b.dataset.pkadd === packSection);
    const label = $('.lgh b', group).textContent;
    $('#lin').placeholder = packSection ? `Добавить в «${label}»` : 'Добавить вещь';
    if (packSection) kbFocus($('#lin'));
  };
}
let packSection = '';

function clearDone(screen) {
  const L = listById(S.list);
  if (!L) return;
  const done = new Set(L.items.filter(x => x.done).map(x => x.item.id));
  if (!done.size) return;
  const nodes = $$('#lbody [data-g="done"] [data-it], #lbody [data-g="recent"] [data-gi]', screen);
  nodes.forEach((node, i) => reduce || node.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(40px)', filter: 'blur(6px)' }],
    { duration: 260, delay: Math.min(i, 8) * 40, fill: 'forwards' }));
  void changeList(L, items => {
    removeItems(items, item => done.has(item.id));
    // Группа сборов без единой вещи больше не нужна.
    if (L.packing) removeItems(items, item => item.kind === 'group' && !items.some(child => child.parentId === item.id));
  }, null, null, reduce ? 0 : 300 + Math.min(nodes.length, 8) * 40, screen => {
    flipAround($('#lbody', screen), () => {
      nodes.forEach(node => node.remove());
      const recent = $('[data-g="recent"]', screen);
      if (recent) recent.hidden = true;
      dropEmptyGroups(screen);
    });
  });
}

function removeItems(items, predicate) {
  const removed = new Set(items.filter(predicate).map(item => item.id));
  let changed = true;
  while (changed) {
    changed = false;
    for (const item of items) {
      if (removed.has(item.parentId) && !removed.has(item.id)) { removed.add(item.id); changed = true; }
    }
  }
  for (let i = items.length - 1; i >= 0; i--) if (removed.has(items[i].id)) items.splice(i, 1);
}

const rawList = R.list;
// У «Продуктов» счётчик-плашка не нужен: сверху сразу то, что купить.
R.list = () => !listById(S.list) ? '<div class="glass empty">Список недоступен</div>'
  : listById(S.list).type === 'grocery' ? rawList().replace('class="plate-w lfocus"', 'hidden class="plate-w lfocus"') : rawList();
const rawListCard = listCard;
listCard = (L, j) => L.items.length ? rawListCard(L, j) : rawListCard(L, j).replace('Всё отмечено', L.type === 'grocery' ? 'Нечего покупать' : 'Пусто');

const bindListBody = bindList;
bindList = screen => {
  bindListBody(screen);
  paintLibraryCounter($('#lleft', screen));
};

const updateListCounter = lUpdate;
lUpdate = screen => {
  updateListCounter(screen);
  paintLibraryCounter($('#lleft', screen));
};
const rawListBar = lbarSetup;
lbarSetup = () => {
  const L = listById(S.list);
  if (!L) return;
  phone.classList.toggle('grocery-list', L.type === 'grocery');
  rawListBar();
  packSection = '';
  if (L.packing) $('#lin').placeholder = 'Добавить вещь';
  else if (L.type === 'grocery') $('#lin').placeholder = 'Найти или добавить продукт';
};
// Подсказки над полем — только пока печатаешь: пустому полю хватает каталога на странице.
lsug = query => {
  const L = listById(S.list), box = $('#lsug');
  const q = norm(String(query || '').trim());
  const matches = L?.type === 'grocery' && q ? CATALOG.filter(([name]) => norm(name).includes(q))
    .sort((a, b) => norm(a[0]).indexOf(q) - norm(b[0]).indexOf(q)).slice(0, 12) : [];
  const has = new Set((L?.items || []).filter(x => !x.done).map(x => norm(x.t)));
  const html = matches.map(([name, cat, unit]) => `<button class="ltile${has.has(norm(name)) ? ' has' : ''}" data-add="${esc2(name)}" data-c="${cat}" data-u="${unit}">${pictureOf(name, cat)}<span>${esc2(name)}</span></button>`).join('');
  if (box.innerHTML !== html) box.innerHTML = html;
  box.classList.toggle('on', !!matches.length && document.activeElement === $('#lin'));
};

listBody = (L, anim = true) => L.type === 'grocery' ? groceryBody(L, anim) : rowsBody(L, anim) + packingTail(L);
const htmlNode = html => { const box = document.createElement('template'); box.innerHTML = html.trim(); return box.content.firstElementChild; };

const groceryBindings = new WeakMap();
bindRows = screen => {
  const L = listById(S.list);
  if (!L) return;
  const body = $('#lbody', screen);
  groceryBindings.get(body)?.();
  groceryBindings.delete(body);
  body.onclick = body.onpointerdown = body.onpointermove = body.onpointerup = body.onpointercancel = body.oncontextmenu = null;
  if (L.type === 'grocery') { bindGrocery(screen, body); return; }
  $$('[data-it]', body).forEach(row => bindRow(screen, row));
  $$('.lgrp[data-g]', body).forEach(group => bindGroup(screen, group));
  paintCounts(screen);
  if (packSection) $$('[data-pkadd]', body).forEach(button => button.classList.toggle('on', button.dataset.pkadd === packSection));
  if (!L.packing) return;
  for (const button of $$('[data-pkgen]', body)) button.onclick = () => void generatePacking(L.record.id);
  const trip = $('[data-pktrip-edit]', body);
  if (trip) trip.onclick = () => { const current = listById(S.list); if (current?.packing) openTripSheet(current); };
  const memory = $('[data-pkmem]', body);
  if (memory) memory.onclick = openPackingMemory;
};

function renderSubs(row, x) {
  const check = $('[data-chk]', row);
  $('.subs', row).innerHTML = (x.sub || []).map(([text, done], i) => subItem(text, done, i)).join('');
  const heading = $('.ltw', row);
  $('.sc', heading)?.remove();
  heading.insertAdjacentHTML('beforeend', lsubChip(x));
  check.classList.toggle('ready', !!x.sub?.length && x.sub.every(sub => sub[1]) && !x.done);
}

function bindRow(screen, row) {
  const id = row.dataset.it;
  const current = () => { const L = listById(S.list); return [L, L?.items.find(item => item.id === id)]; };
  const check = $('[data-chk]', row);
  const setText = (L, x, target, name = x.t, amount = x.q, unit = x.unit) => {
    if (L.packing) Object.assign(target, { text: name, quantity: Math.min(99, Math.max(1, Math.round(amount || 1))), edited: true });
    else target.text = displayItem(name, amount, unit);
  };
  const setTextOf = (node, text) => { if (node && node.textContent !== String(text)) node.textContent = text; };
  const repaint = () => {
    const [L, x] = current();
    if (!x) return;
    const quantity = $('[data-q]', row);
    if (quantity) {
      const shown = L.packing ? (x.q > 1 ? '× ' + x.q : '') : fmtQ(x);
      setTextOf(quantity, shown || '＋');
      quantity.classList.toggle('empty', !shown);
    }
    setTextOf($('.stepper b', row), x.q || 0);
    setTextOf($('[data-unit]', row), x.unit || 'шт');
    check.setAttribute('aria-label', `${x.done ? 'Вернуть' : 'Отметить'}: ${x.t}`);
  };
  const expand = () => {
    const expanded = row.classList.contains('open');
    $$('.lrow.open', screen).forEach(node => node.classList.remove('open'));
    row.classList.toggle('open', !expanded);
  };
  check.onclick = () => {
    const [L, x] = current();
    if (!x) return;
    // Отметка и вспышка сразу, пункт переезжает в «Готово» через 0,38 с — тем же узлом, без перерисовки списка.
    const done = !x.done;
    row.classList.toggle('done', done);
    row.classList.remove('open');
    if (done) pulse(check);
    void changeItem(L, x, target => {
      target.done = done;
      if (!L.packing) {
        if (done) target.doneAt = Date.now();
        for (const sub of target.subtasks || []) sub.done = done;
      }
    }, false, done ? 380 : 80, screen => {
      const [fresh, item] = current();
      if (!item || !row.isConnected) return false;
      flipAround($('#lbody', screen), () => { placeRow(screen, fresh, row, item); dropEmptyGroups(screen); });
      row.classList.toggle('done', !!item.done);
      if (!fresh.packing) renderSubs(row, item);
      repaint();
    });
  };
  const quantity = $('[data-q]', row);
  if (quantity) quantity.onclick = expand;
  const heading = $('.ltw', row);
  heading.onclick = event => {
    const [L, x] = current();
    if (!x) return;
    if (event.target.closest('.sc') || x.done) { expand(); return; }
    row.classList.add('open');
    inlineEdit($('.lt', row), text => {
      const [fresh, item] = current();
      if (item) void changeItem(fresh, item, target => setText(fresh, item, target, text), false, 0, repaint);
    });
  };
  row.onclick = event => { if (event.target === row) expand(); };
  $$('[data-step]', row).forEach(button => {
    button.onclick = () => {
      const [L, x] = current();
      if (!x) return;
      const step = x.unit === 'г' ? 50 : ['кг', 'л'].includes(x.unit) ? .5 : 1;
      let value = Math.max(L.packing ? 1 : 0, Math.round(((x.q || 0) + step * Number(button.dataset.step)) * 10) / 10);
      if (L.packing) value = Math.min(99, Math.round(value));
      if (value === (x.q || 0)) return;
      void changeItem(L, x, target => setText(L, x, target, x.t, value, x.unit || (L.packing ? '' : 'шт')), false, 0, () => {
        repaint();
        reduce || $('.stepper b', row).animate([{ transform: `translateY(${-6 * button.dataset.step}px)`, opacity: .3 }, { transform: 'none', opacity: 1 }],
          { duration: 300, easing: 'cubic-bezier(.19,1,.22,1)' });
      });
    };
  });
  const unit = $('[data-unit]', row);
  if (unit) unit.onclick = () => {
    const [L, x] = current();
    if (x && !L.packing) void changeItem(L, x, target => setText(L, x, target, x.t, x.q || 1, UNITS[(UNITS.indexOf(x.unit) + 1) % UNITS.length]), false, 0, repaint);
  };
  const remember = $('[data-remember]', row);
  if (remember) remember.onclick = () => {
    const [L, x] = current();
    if (!x) return;
    const on = !x.item.remember;
    void changeItem(L, x, target => { target.remember = on; }, false, 0, () => {
      remember.classList.toggle('on', on);
      remember.setAttribute('aria-pressed', on);
    });
    toast(on ? 'Вещь будет в каждых новых сборах' : 'Вещь больше не добавляется сама');
  };
  const subInput = $('.st-in', row);
  if (subInput) {
    subInput.onkeydown = event => {
      if (event.key !== 'Enter' || !subInput.value.trim()) return;
      event.preventDefault();
      const [L, x] = current();
      if (!x) return;
      const text = capital(subInput.value.trim());
      const sub = crypto.randomUUID();
      subInput.value = '';
      void changeItem(L, x, target => { (target.subtasks ||= []).push({ id: sub, text, done: false }); }, false, 0, () => {
        const [, item] = current();
        if (!item) return false;
        renderSubs(row, item);
        const last = $('.subs', row).lastElementChild;
        if (last) appear(last);
        revealAboveKb(subInput, 130);
      });
    };
    $('.subs', row).onclick = event => {
      const subRow = event.target.closest('[data-si]');
      const [L, x] = current();
      const sub = x?.item.subtasks?.[Number(subRow?.dataset.si)];
      if (!sub) return;
      event.stopPropagation();
      const edit = fn => {
        const [fresh, item] = current();
        if (item) void changeItem(fresh, item, target => {
          const items = target.subtasks || [];
          const index = items.findIndex(entry => entry.id === sub.id);
          if (index >= 0) fn(items, index);
        }, false, 0, () => { const [, latest] = current(); if (!latest) return false; renderSubs(row, latest); });
      };
      if (event.target.closest('.sbox')) {
        if (!sub.done) pulse(event.target.closest('.sbox'));
        edit((items, i) => { items[i].done = !sub.done; });
      } else inlineEdit($('span:last-child', subRow), text => edit((items, i) => { items[i].text = text; }),
        () => edit((items, i) => { items.splice(i, 1); }));
    };
  }
  const [, first] = current();
  const image = safeURL(first?.item.image?.url);
  if (image) $('.more > div', row).insertAdjacentHTML('beforeend', `<img src="${esc2(image)}" alt="" loading="lazy" style="max-width:100%;max-height:180px;border-radius:12px">`);
  $('[data-del]', row).onclick = () => {
    const [L, x] = current();
    if (!x) return;
    reduce || row.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(40px)', filter: 'blur(6px)' }], { duration: 260, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    void changeList(L, (items, target) => {
      removeItems(items, item => item.id === x.item.id);
      // Удалённую вещь ИИ не возвращает при пересборке.
      if (L.packing && x.item.key) target.packing.removedKeys = [...new Set([...(target.packing.removedKeys || []), x.item.key])].slice(-200);
    }, null, null, reduce ? 0 : 260, screen => {
      flipAround($('#lbody', screen), () => { row.remove(); dropEmptyGroups(screen); });
    });
  };
}

/* ── «Продукты»: плитки как в магазине. Нажатие — куплено/снова нужно, долгое нажатие — уточнение ── */
function syncCatalog(body, L) {
  const active = new Map(L.items.filter(x => !x.done).map(x => [norm(x.t), x]));
  const count = $('[data-g="buy"] [data-cnt]', body);
  if (count && count.textContent !== String(active.size || '')) count.textContent = active.size || '';
  for (const tile of $$('[data-gc]', body)) {
    const item = active.get(norm(tile.dataset.gc));
    const on = !!item;
    const small = tile.querySelector('small');
    const label = item ? itemQuantityText(item) : '';
    if (small.textContent !== label) small.textContent = label;
    if (small.hidden === on) small.hidden = !on;
    if (tile.classList.contains('on') === on) continue;
    tile.classList.toggle('on', on);
    tile.setAttribute('aria-pressed', on);
  }
}
function placeTile(body, L, tile, x) {
  const grid = x.done ? $('[data-grid="recent"]', body) : buyGrid(body, x.cat || 'misc');
  if (x.done) grid.prepend(tile);
  else {
    const index = L.items.findIndex(item => item.id === x.id);
    const next = $$('[data-gi]', grid).find(node => node !== tile && L.items.findIndex(item => item.id === node.dataset.gi) > index);
    if (next) next.before(tile); else grid.append(tile);
  }
  tidyBuy(body);
  $('[data-g="recent"]', body).hidden = !$('[data-gi]', $('[data-grid="recent"]', body));
}
// Keep the remaining hit targets still while a shopper taps across the shelf.
const buyBursts = new WeakMap();
function scheduleBuyTransfer(body, tile, listId) {
  let burst = buyBursts.get(body);
  if (!burst) {
    burst = { tiles: new Set(), timer: 0 };
    buyBursts.set(body, burst);
  }
  burst.tiles.add(tile);
  clearTimeout(burst.timer);
  burst.timer = setTimeout(() => {
    buyBursts.delete(body);
    if (!body.isConnected || curId() !== 'list' || S.list !== listId) return;
    const list = listById(listId);
    if (!list) return;
    const moves = [...burst.tiles].filter(node => body.contains(node) && node.parentElement.dataset.grid === 'buy').map(node =>
      [node, list.items.find(item => item.id === node.dataset.gi)]).filter(([, item]) => item?.done);
    if (!moves.length) return;
    flipAround(body, () => {
      for (const [node, item] of moves) placeTile(body, list, node, item);
    }, moves.map(([node]) => node));
  }, 190);
}
function repaintTile(screen, id, move, catalogAnchor, fromBuy = false) {
  const L = listById(S.list);
  const x = L?.items.find(item => item.id === id);
  const body = $('#lbody', screen);
  const tile = $$('[data-gi]', body).find(node => node.dataset.gi === id);
  if (!x || !tile) return false;
  const fresh = htmlNode(tileHTML(x));
  const apply = () => {
    tile.className = fresh.className;
    tile.setAttribute('aria-label', fresh.getAttribute('aria-label'));
    if (tile.textContent !== fresh.textContent) tile.replaceChildren(...fresh.childNodes);
    if (move) placeTile(body, L, tile, x);
    syncCatalog(body, L);
  };
  if (fromBuy && (buyBursts.has(body) || $$('[data-grid="buy"] [data-gi]', body).length > 1)) {
    tile.className = fresh.className;
    tile.setAttribute('aria-label', fresh.getAttribute('aria-label'));
    syncCatalog(body, L);
    scheduleBuyTransfer(body, tile, L.id);
  } else if (move) flipAround(body, apply, tile, catalogAnchor);
  else apply();
}
function toggleGrocery(id, catalogAnchor, fromBuy = false) {
  const L = listById(S.list);
  const x = L?.items.find(item => item.id === id);
  if (!x) return Promise.resolve(false);
  const done = !x.done, doneAt = Date.now();
  return changeItem(L, x, target => { target.done = done; if (done) target.doneAt = doneAt; }, false, 0, screen => repaintTile(screen, id, true, catalogAnchor, fromBuy));
}
async function groceryAdd(value, catalogAnchor, spec = '') {
  const L = listById(S.list);
  const name = capital(String(value || '').trim().replace(/\s+/g, ' '));
  if (!L || !name) return false;
  const known = L.items.find(item => !item.done && norm(item.t) === norm(name)) || L.items.find(item => norm(item.t) === norm(name));
  if (known && !known.done) {
    const tile = $$('#lbody [data-gi]').find(node => node.dataset.gi === known.id);
    if (tile) { pulse(tile); revealAboveKb(tile, 130); }
    return true;
  }
  if (known) return toggleGrocery(known.id, catalogAnchor);
  const id = crypto.randomUUID();
  return changeList(L, items => { if (!items.some(item => item.id === id)) items.push({ id, text: spec ? `${name} — ${spec}` : name, done: false }); }, null, null, 0, screen => {
    const fresh = listById(S.list);
    const x = fresh?.items.find(item => item.id === rowId(id));
    const body = $('#lbody', screen);
    if (!x) return false;
    const tile = htmlNode(tileHTML(x));
    flipAround(body, () => { placeTile(body, fresh, tile, x); syncCatalog(body, fresh); }, null, catalogAnchor);
    if (!reduce) tile.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 180 });
    // A catalog tap keeps the shelf under the finger.
    if (!catalogAnchor && document.activeElement === $('#lin')) revealAboveKb(tile, 30);
  });
}
function openSpec(id) {
  const L = listById(S.list);
  const x = L?.items.find(item => item.id === id);
  if (!x) return;
  const quick = ['1 шт', '2 шт', '6 шт', '300 г', '500 г', '1 кг', '1 л', '2 л', '1 уп'];
  openSy(`<div class="syh lsheet">${esc2(x.t)}<small>Продукты</small></div><form class="glow-record">
    <label class="glass syq"><small>Название</small><input name="t" maxlength="120" value="${esc2(x.t)}" autocomplete="off"></label>
    <label class="glass syq"><small>Уточнение: сколько или какой</small><input name="spec" maxlength="80" value="${esc2(x.spec || '')}" placeholder="2 л, обезжиренное" autocomplete="off" enterkeyhint="done"></label>
    <div class="chips pkch">${quick.map(q => `<button type="button" class="chip" data-quick="${q}">${q}</button>`).join('')}</div>
    <div class="mact"><button class="btn main" type="submit">Готово</button><button class="btn glass" type="button" data-gdel>Удалить</button></div></form>`, sheet => {
    const form = $('form', sheet);
    $('.chips', form).onclick = event => {
      const button = event.target.closest('[data-quick]');
      if (!button) return;
      form.elements.spec.value = button.dataset.quick;
      for (const chip of $$('[data-quick]', form)) chip.classList.toggle('on', chip === button);
    };
    form.onsubmit = event => {
      event.preventDefault();
      const name = capital(form.elements.t.value.trim().replace(/\s+/g, ' ')) || x.t;
      const spec = form.elements.spec.value.trim().replace(/\s+/g, ' ');
      closeSy();
      const fresh = listById(S.list);
      const item = fresh?.items.find(row => row.id === id);
      // Переименование может перенести продукт в другой отдел — плитка переезжает с FLIP.
      if (item) void changeItem(fresh, item, target => { target.text = spec ? `${name} — ${spec}` : name; }, false, 0,
        screen => repaintTile(screen, id, groceryCatOf(name) !== item.cat));
    };
    $('[data-gdel]', form).onclick = () => {
      closeSy();
      const fresh = listById(S.list);
      const item = fresh?.items.find(row => row.id === id);
      if (!item) return;
      void changeList(fresh, items => removeItems(items, row => row.id === item.item.id), null, null, 0, screen => {
        const body = $('#lbody', screen);
        flipAround(body, () => {
          $$('[data-gi]', body).find(node => node.dataset.gi === id)?.remove();
          tidyBuy(body);
          $('[data-g="recent"]', body).hidden = !$('[data-gi]', $('[data-grid="recent"]', body));
          syncCatalog(body, listById(S.list));
        });
      });
    };
  });
}
function bindGrocery(screen, body) {
  function describe(tile) {
    const L = listById(S.list);
    if (!L || L.type !== 'grocery') return null;
    const catalog = tile.dataset.gc;
    const lookup = list => catalog
      ? list.items.find(row => !row.done && norm(row.t) === norm(catalog)) || list.items.find(row => norm(row.t) === norm(catalog))
      : list.items.find(row => row.id === tile.dataset.gi);
    const item = lookup(L);
    if (!item && !catalog) return null;
    const name = item?.t || catalog;
    const lease = libraryLease();
    const valid = () => {
      if (!tile.isConnected || curId() !== 'list' || S.list !== L.id || libraryLease() !== lease) return false;
      const current = listById(L.id);
      if (!current) return false;
      const latest = lookup(current);
      return latest?.id === item?.id && latest?.item.text === item?.item.text && latest?.done === item?.done;
    };
    return { ...quantity(item?.spec || '', groceryUnitOf(name)), name, tile, item, catalog, valid };
  }
  function commit(c, value) {
    const label = quantityLabel(value, c.base);
    const spec = c.note ? label + ', ' + c.note : label;
    if (!c.item) { void groceryAdd(c.name, c.tile, spec); return; }
    const restore = !!c.catalog && c.item.done;
    void changeItem(listById(S.list), c.item, target => {
      target.text = c.name + ' — ' + spec;
      if (restore) target.done = false;
    }, false, 0, current => repaintTile(current, c.item.id, restore, c.catalog ? c.tile : null));
  }
  const chips = $('.gchips', body);
  const stopFade = chips && bindCatalogFade(chips);
  const stopGesture = bindQuantityGesture(body, describe, commit, openSpec);
  groceryBindings.set(body, () => { stopFade?.(); stopGesture(); });
  body.onclick = event => {
    const item = event.target.closest('[data-gi]');
    if (item) {
      void toggleGrocery(item.dataset.gi, null, item.parentElement.dataset.grid === 'buy');
      return;
    }
    const tile = event.target.closest('[data-gc]');
    if (tile) {
      const L = listById(S.list);
      const active = L?.items.find(x => !x.done && norm(x.t) === norm(tile.dataset.gc));
      void (active ? toggleGrocery(active.id, tile) : groceryAdd(tile.dataset.gc, tile));
      return;
    }
    if (event.target.closest('[data-clear]')) clearDone(screen);
  };
  if (chips) chips.onclick = event => {
    event.stopPropagation();
    const chip = event.target.closest('[data-gsec]');
    const L = listById(S.list);
    if (chip && L && !chip.classList.contains('on')) showCatalog(body, L, chip.dataset.gsec);
  };
}

lAdd = async value => {
  const L = listById(S.list);
  const name = capital(String(value || '').trim().replace(/\s+/g, ' '));
  if (!L || !name) return false;
  if (L.type === 'grocery') return groceryAdd(name);
  const id = crypto.randomUUID();
  const section = packSection || 'personal';
  return changeList(L, items => {
    if (items.some(item => item.id === id)) return;
    items.push({ id, text: name, done: false, ...(L.packing ? { quantity: 1, section, source: 'manual' } : {}) });
  }, rowId(id), null, 0, screen => {
    const fresh = listById(S.list);
    const x = fresh?.items.find(item => item.id === rowId(id));
    if (!x) return false;
    const row = htmlNode(rowHTML(fresh, x));
    flipAround($('#lbody', screen), () => placeRow(screen, fresh, row, x));
    bindRow(screen, row);
    appear(row);
    requestAnimationFrame(() => {
      if (!row.isConnected || curId() !== 'list' || S.list !== L.id) return;
      const remaining = row.getBoundingClientRect().bottom - $('#lbar').getBoundingClientRect().top + 8;
      if (remaining > 0) screen.scrollBy({ top: remaining, behavior: reduce ? 'instant' : 'smooth' });
    });
  });
};

let draftRevision = 0;
$('#lin').addEventListener('input', () => { draftRevision++; });
async function addFromInput(value, cat, unit) {
  if (!String(value || '').trim()) return;
  const input = $('#lin'), before = input.value;
  const list = S.list, lease = libraryLease(), revision = ++draftRevision;
  input.value = '';
  lsug('');
  const saved = await lAdd(value, cat, unit);
  if (!saved && curId() === 'list' && S.list === list && libraryLease() === lease &&
      revision === draftRevision && !input.value) {
    input.value = before;
    lsug(before);
  }
}
$('#lin').onkeydown = event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  void addFromInput(event.currentTarget.value);
};
$('#ladd').onclick = () => {
  const input = $('#lin');
  if (input.value.trim()) void addFromInput(input.value);
  else kbFocus(input);
};
/* Keep the list and its background at their pre-keyboard size. Both adjustResize
   and visual-only keyboards report the visible bottom through visualViewport. */
(() => {
  const viewport = window.visualViewport;
  if (!viewport || !document.documentElement.hasAttribute('data-glow-release') ||
      !matchMedia('(pointer: coarse)').matches) return;

  const input = $('#lin');
  // AppActivity uses adjustResize. Android animates the WebView surface and can
  // briefly report the same IME in visualViewport before layout catches up.
  const nativeResize = /\bSorokaAndroid\//.test(navigator.userAgent);
  let height = 0, width = 0, frame = 0, closeTimer = 0;
  const navigation = new MutationObserver(() => {
    if (!phone.classList.contains('listing')) release();
  });

  function release() {
    window.SorokaAndroid?.groceryKeyboard?.(false);
    cancelAnimationFrame(frame);
    clearTimeout(closeTimer);
    frame = height = 0;
    navigation.disconnect();
    phone.classList.remove('list-ime');
    phone.style.removeProperty('--list-frame-height');
    phone.style.removeProperty('--list-visible-bottom');
  }

  function update() {
    frame = 0;
    if (!height) return;
    if (innerWidth !== width || viewport.scale !== 1) return release();
    const inset = Math.max(0, Math.round(height - viewport.height - viewport.offsetTop));
    if (!inset && document.activeElement !== input) return release();
    if (!nativeResize) phone.style.setProperty('--list-visible-bottom', Math.round(viewport.height + viewport.offsetTop) + 'px');
  }

  function schedule() {
    if (height && !frame) frame = requestAnimationFrame(update);
  }

  function begin() {
    clearTimeout(closeTimer);
    if (height || viewport.scale !== 1 || !phone.classList.contains('listing')) return;
    window.SorokaAndroid?.groceryKeyboard?.(true);
    height = phone.getBoundingClientRect().height;
    width = innerWidth;
    phone.style.setProperty('--list-frame-height', height + 'px');
    phone.classList.add('list-ime');
    navigation.observe(phone, { attributes: true, attributeFilter: ['class'] });
    update();
  }

  $('#lbar').addEventListener('mousedown', event => {
    if (document.activeElement === input && event.target.closest('button')) event.preventDefault();
  });
  input.addEventListener('focus', begin);
  input.addEventListener('click', begin);
  input.addEventListener('blur', event => {
    if (!height) return;
    if (event.relatedTarget || viewport.height + viewport.offsetTop >= height - 1) return release();
    // Android can send blur before its last resize, or omit that resize on navigation.
    closeTimer = setTimeout(release, 450);
  });
  viewport.addEventListener('resize', schedule);
  viewport.addEventListener('scroll', schedule);
  window.addEventListener('resize', schedule);
})();

$('#lsug').addEventListener('click', event => {
  const tile = event.target.closest('[data-add]');
  if (!tile) return;
  event.stopImmediatePropagation();
  void addFromInput(tile.dataset.add, tile.dataset.c, tile.dataset.u);
}, true);

let recipeTime = 0;
const originalRecList = recList;
const originalRecipeOverview = recipesOverview;
let inRecipeFilter = false;
function withRecipeTime(fn) {
  if (inRecipeFilter) return fn();
  const previous = S.rt;
  S.rt = recipeTime;
  inRecipeFilter = true;
  try { return fn(); }
  finally { recipeTime = S.rt; S.rt = previous; inRecipeFilter = false; }
}
recList = () => withRecipeTime(originalRecList);
recipesOverview = () => withRecipeTime(originalRecipeOverview);

const bindRecipeGrid = bindRecipes;
bindRecipes = screen => {
  bindRecipeGrid(screen);
  for (const button of $$('[data-rt]', screen)) {
    const fn = button.onclick;
    button.onclick = () => withRecipeTime(fn);
  }
  $('[data-addrec]', screen).onclick = () => openRecordEditor('recipes', null, {
    saved: id => openRecipe(rowId(id)),
  });
};

const rawRecipe = R.recipe;
R.recipe = () => recById(S.rec) ? rawRecipe() : '<div class="glass empty">Рецепт недоступен</div>';
const prototypeRecipe = bindRecipe;
bindRecipe = screen => {
  const recipe = recById(S.rec);
  if (!recipe) return;
  prototypeRecipe(screen);
  $('#rcgo').disabled = recipe.steps.length === 0;
  $('[data-shop]', screen).onclick = async event => {
    const button = event.currentTarget;
    const missing = recipe.ing.filter((_, i) => !S.rhave[recipe.id]?.has(i));
    if (!missing.length) return;
    const factor = portionsOf(recipe) / recipe.serv;
    if (!shoppingDraft || shoppingDraft.recipe !== recipe.id) {
      const list = LISTS.find(L => L.type === 'grocery' && norm(L.t) === 'продукты');
      const items = [];
      for (const [title, quantity, , , unit] of missing) {
        const matching = list?.items.find(item => !item.done && item.unit === unit && norm(item.t) === norm(title));
        const existing = items.find(item => item.unit === unit && norm(item.title) === norm(title));
        const amount = quantity === null ? 0 : Math.round(quantity * factor * 100) / 100;
        if (existing) existing.amount += amount;
        else items.push({ id: matching?.item.id || crypto.randomUUID(), title, unit, amount: (matching?.q || 0) + amount });
      }
      shoppingDraft = { recipe: recipe.id, listId: list ? list.record.id : newId(), create: !list, items };
    }
    const draft = shoppingDraft;
    button.disabled = true;
    const ok = await saveRecord('lists', draft.listId, list => {
      list.title ||= 'Продукты';
      list.items ||= [];
      for (const item of draft.items) {
        const existing = list.items.find(row => row.id === item.id);
        const text = displayItem(item.title, item.amount, item.unit);
        if (existing) existing.text = text;
        else list.items.push({ id: item.id, text, done: false });
      }
    }, { create: draft.create });
    button.disabled = false;
    if (ok) { shoppingDraft = null; toast('Добавлено в «Продукты»'); }
  };
};

const prototypeCook = openCook;
openCook = button => {
  if (!recById(S.rec)?.steps.length) return;
  if (cookingRecipe !== S.rec) {
    cookingRecipe = S.rec;
    CK.timers.clear();
  }
  prototypeCook(button);
};
$('#cook').addEventListener('click', async event => {
  const button = event.target.closest('[data-cdone]');
  if (!button) return;
  event.stopImmediatePropagation();
  button.disabled = true;
  const lease = libraryLease();
  const ok = await saveRecord('recipes', fromRow(S.rec), target => { target.viewed = true; });
  if (lease !== libraryLease()) return;
  button.disabled = false;
  if (ok) { closeCook(); toast('Рецепт отмечен как приготовленный'); }
}, true);

export function editListOrRecipe(screen) {
  if (screen === 'recipe') {
    const recipe = recById(S.rec);
    if (recipe) openRecordEditor('recipes', recipe.record, { deleted: pop });
  } else {
    const list = listById(S.list);
    if (!list) return;
    if (list.packing) openTripSheet(list);
    else openRecordEditor('lists', list.record, { deleted: pop, saved: () => setHead('list', 0) });
  }
}


// Корзина в шапке списка: удаление с подтверждением (как у фильма).
const pendingListDeletions = new Set();
export function deleteList(trigger) {
  const L = listById(S.list);
  if (!L || pendingListDeletions.has(L.id)) return;
  const id = L.id;
  const lease = libraryLease();
  const sameList = () => libraryLease() === lease && curId() === 'list' && S.list === id;
  const title = 'Удалить список?';
  confirmMore(title, L.t, 'Удалить', async (_fields, form) => {
    if (!sameList() || pendingListDeletions.has(id)) return false;
    pendingListDeletions.add(id);
    try {
      if (!await saveRecord(L.packing ? 'notes' : 'lists', listId(L), () => {}, { remove: true })) {
        throw Error('Не удалось удалить. Попробуй ещё раз.');
      }
      if (form.closest('#sySheet.on')) closeSy();
      // Список могли открыть с главной «Сохранённого» — возвращаемся в раздел «Списки».
      if (sameList()) { S.cat ||= 'lists'; pop(); }
      return false;
    } finally {
      pendingListDeletions.delete(id);
    }
  }, form => {
    const sheet = form.closest('#sySheet');
    const cancel = $('[data-more-close]', form);
    const confirm = $('[type="submit"]', form);
    form.classList.add('film-delete');
    $('.empty', form).id = 'list-delete-name';
    sheet.setAttribute('aria-label', title);
    sheet.setAttribute('aria-describedby', 'list-delete-name');
    confirm.classList.replace('main', 'glass');
    confirm.classList.add('arm');
    confirm.before(cancel);
    cancel.focus({ preventScroll: true });
    syOnClose = () => {
      sheet.removeAttribute('aria-label');
      sheet.removeAttribute('aria-describedby');
      if (sameList() && listById(id)) trigger?.focus({ preventScroll: true });
    };
  });
}

// Ветка подпунктов видна только у раскрытого пункта и уходит под кружок (не пересекает его);
// ровно по центру колонки отметки. Зачёркивание — по каждой строке, а не одной чертой посередине.
const listLineStyle = document.createElement('style');
listLineStyle.textContent = `
  .lrow .chk{position:relative;z-index:1}
  .lrow .subs::before{left:20px;width:2px;transition:opacity .25s}
  .lrow:not(.open) .subs::before{opacity:0}
  .lrow .lt::after,.ev b::after,.st-i span::after,.trow b::after{display:none}
  .lrow .lt,.ev b,.st-i span,.trow b{text-decoration:line-through;text-decoration-thickness:1.5px;text-decoration-color:transparent;
    transition:color .4s,text-decoration-color .45s cubic-bezier(.65,0,.35,1)}
  .lrow.done .lt,.ev.done b,.st-i.done span,.trow.done b{text-decoration-color:rgba(255,255,255,.4)}
  .lt[contenteditable="true"],.st-i>span[contenteditable="true"]{text-decoration-color:transparent}`;
document.head.append(listLineStyle);
