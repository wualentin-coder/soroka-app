import './note-ink.js';
import { noteEditableHtml, noteSerialize } from './note-format.mjs';

const noteInk = window.flowNoteInk;
const prototypeList = notesList;
const prototypeEditor = R.note;
const prototypeGo = go;
const prototypePop = pop;
const prototypeHeadAction = $('#hAct').onclick;
const prototypePlaceEnd = placeEnd;
const updateLabel = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short' });

let records = null;
let folders = [];
let filter = null;
let draft = null;
let writeNote;
let canonicalId;
const pendingDeletes = new Set();
const HOLD_MS = 420;
const MOVE_PX = 10;
let armed = null;
let suppressClickUntil = 0;

let startup;
export function connectNoteWrites(write, resolveId, status) {
  startup = status;
  writeNote = write;
  canonicalId = resolveId;
}

function renderedBody(description) {
  const template = document.createElement('template');
  template.innerHTML = noteEditableHtml(description);
  for (const image of $$('img', template.content)) {
    const src = image.getAttribute('src');
    if (/^https?:\/\//i.test(src) || /^data:image\/(?:png|jpeg|webp|gif|avif);base64,/i.test(src)) continue;
    image.closest('figure').replaceWith(document.createTextNode(`![${image.alt}](${src})`));
  }
  return template.innerHTML;
}

function noteRow(record) {
  const stamp = new Date(record.updated ?? record.created ?? NaN);
  return { id: encodeURIComponent(record.id), t: record.title || '', sec: esc2(record.topic || 'Без папки'),
    topic: record.topic || '', pin: Boolean(record.pinned),
    upd: Number.isFinite(+stamp) ? updateLabel.format(stamp) : '',
    get html() {
      const value = renderedBody(record.description);
      Object.defineProperty(this, 'html', { value, writable:true, enumerable:true, configurable:true });
      return value;
    } };
}

export function adoptNotes(snapshot) {
  NOTES.length = 0;
  if (!snapshot) {
    const closeEditor = draft && curId() === 'note';
    records = null;
    folders = [];
    filter = null;
    S.nq = '';
    draft = null;
    if (closeEditor) prototypePop();
    return;
  }
  const notes = snapshot.notes.filter(record => !record.packing);
  records = new Map(notes.map(record => [String(record.id), record]));
  folders = [...new Set([...(snapshot.savedSections?.notes || []).map(item => item.name),
    ...notes.map(record => record.topic)].filter(Boolean))];
  if (filter && !folders.includes(filter)) filter = null;
  NOTES.push(...notes.map(noteRow));
  if (draft?.isNew && !NOTES.some(note => note.id === S.note)) {
    NOTES.push({ ...noteRow(draft.record), unsaved: true });
  }
}

notesGrid = () => {
  if (startup?.loading()) return '<div class="glass empty in" role="status" data-notes-loading style="column-span:all">Загружаем заметки…</div>';
  const query = S.nq.trim().toLocaleLowerCase('ru');
  const rows = NOTES.filter(note => !note.unsaved && (filter === null || note.topic === filter) &&
    (!query || `${note.t} ${noteText(note.html)}`.toLocaleLowerCase('ru').includes(query)));
  rows.sort((a, b) => Number(b.pin) - Number(a.pin));
  return rows.length ? rows.map(noteCard).join('') : '<div class="glass empty in" style="column-span:all">Ничего не нашлось</div>';
};

notesList = () => {
  const template = document.createElement('template');
  template.innerHTML = prototypeList();
  const chips = $('.nsec', template.content);
  chips.replaceChildren(...[null, ...folders].map((folder, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `chip${filter === folder ? ' on' : ''}`;
    button.dataset.noteFolder = index;
    button.setAttribute('aria-pressed', String(filter === folder));
    button.textContent = folder ?? 'Все';
    return button;
  }));
  return template.innerHTML;
};

bindNotes = screen => {
  const grid = $('#ngrid', screen);
  let shown = grid.innerHTML;
  const refresh = () => {
    dismissNoteDelete();
    const next = notesGrid();
    if (next === shown) return;
    grid.innerHTML = next;
    shown = next;
    stagger(grid);
  };
  $('#nq', screen).oninput = event => { S.nq = event.target.value; refresh(); };
  bindNoteCardHold(grid);
  grid.onclick = event => {
    if (performance.now() < suppressClickUntil || armed) return;
    const button = event.target.closest('[data-note]');
    if (button) openSavedNote(decodeURIComponent(button.dataset.note));
  };
  for (const button of $$('[data-note-folder]', screen)) {
    button.onclick = () => {
      filter = [null, ...folders][Number(button.dataset.noteFolder)] ?? null;
      for (const chip of $$('[data-note-folder]', screen)) {
        chip.classList.toggle('on', chip === button);
        chip.setAttribute('aria-pressed', String(chip === button));
      }
      refresh();
    };
  }
  $('[data-newnote]', screen).onclick = () => openSavedNote();
};

export function openSavedNote(id, description = '') {
  if (!records || draft) return;
  const existing = id == null ? null : records.get(String(id));
  if (id != null && !existing) { toast('Заметка недоступна'); return; }
  const record = existing || { id: crypto.randomUUID(), title: '', description, topic: filter || '', pinned: false };
  const row = noteRow(record);
  if (!existing) NOTES.push({ ...row, unsaved: true });
  const opened = { record, topic: record.topic || '', pending: false, isNew: !existing };
  if (curId() === 'savedCat' && S.cat === 'notes') {
    opened.list = { top: $('.screen[data-s="savedCat"]').scrollTop, query: S.nq, folder: filter };
  }
  draft = opened;
  S.cat = 'notes';
  S.note = row.id;
  prototypeGo('note');
  if (!existing) setTimeout(() => {
    if (draft === opened && curId() === 'note' && !opened.title.closest('.note-ed').contains(document.activeElement)) kbFocus(opened.title);
  }, 120);
  return true;
}

R.note = () => draft && noteById(S.note) ? prototypeEditor() : '';

const prototypeBindNote = bindNote;
bindNote = screen => {
  if (!draft || !$('#nb', screen)) return;
  prototypeBindNote(screen);
  const opened = draft;
  opened.title = $('#nt', screen);
  opened.title.maxLength = 200;
  opened.body = $('#nb', screen);
  opened.ink = noteInk.mount(opened.body);
  opened.serialized = serialize(opened.body);
  const folder = $('#nsecBtn', screen);
  folder.onclick = () => {
    const options = ['', ...folders];
    opened.topic = options[(options.indexOf(opened.topic) + 1) % options.length];
    const label = opened.topic || 'Без папки';
    folder.textContent = label;
    folder.setAttribute('aria-label', `Раздел: ${label}`);
  };
  opened.body.addEventListener('paste', event => {
    event.preventDefault();
    const text = event.clipboardData?.getData('text/plain');
    if (text) document.execCommand('insertText', false, text);
  });
  opened.body.addEventListener('drop', event => event.preventDefault());
};

placeEnd = node => {
  if (node !== draft?.body) { prototypePlaceEnd(node); return; }
  const last = [...node.children].findLast(child => !child.matches('.note-ink-data, .note-ink-layer')) || node;
  const range = document.createRange();
  if (last.matches('figure, table, [contenteditable="false"]')) range.setStartAfter(last);
  else { range.selectNodeContents(last); range.collapse(false); }
  getSelection().removeAllRanges();
  getSelection().addRange(range);
};

function serialize(body) {
  for (const item of $$('.checks li[data-done]', body)) item.dataset.done = '1';
  return noteSerialize(body);
}

function setPen(opened, active) {
  opened.ink.activate(active);
  phone.classList.toggle('inking', active);
  const button = $('#ntool [data-cmd="pen"]');
  button.classList.toggle('on', active);
  button.setAttribute('aria-pressed', String(active));
}

function buildNotePatch(opened, pinned) {
  const normalized = serialize(opened.body);
  const description = normalized === opened.serialized ? opened.record.description || '' : normalized;
  const text = noteInk.unpack(description).body;
  const enteredTitle = opened.title.value.trim();
  if (opened.isNew && !enteredTitle && !text.trim() && !noteInk.strokes(opened.body).length) {
    if (pinned !== undefined) { toast('Добавь текст заметки'); return { abort: true }; }
    return { empty: true };
  }
  if (description.length > 50_000) { toast('Заметка превышает 50 000 символов'); return { abort: true }; }
  const title = enteredTitle || text.split('\n').find(line => line.trim())?.trim().replace(/^#+\s*|^[-*]\s+(\[[ x]\]\s+)?/i, '').slice(0, 80) || 'Заметка';
  const patch = {};
  if (opened.isNew || enteredTitle !== (opened.record.title || '').trim()) patch.title = title;
  if (opened.isNew || description !== (opened.record.description || '')) patch.description = description;
  if (opened.isNew || opened.topic !== (opened.record.topic || '')) {
    patch.topic = opened.topic;
    patch.categoryId = null;
  }
  if (pinned !== undefined) patch.pinned = pinned;
  return { normalized, patch };
}

function applyNoteMutation(id, record, patch) {
  return next => {
    const targetId = String(canonicalId(id));
    const current = next.notes.find(note => String(note.id) === targetId || String(note.id) === String(id));
    if (current) Object.assign(current, patch);
    else next.notes.unshift({
      id: targetId,
      title: record.title || '',
      description: record.description || '',
      topic: record.topic || '',
      pinned: Boolean(record.pinned),
      tags: Array.isArray(record.tags) ? [...record.tags] : [],
      ...patch,
    });
  };
}

async function saveDraft(opened, pinned, { silent = pinned === undefined } = {}) {
  if (!opened?.body || opened.pending || !records) return false;
  const built = buildNotePatch(opened, pinned);
  if (built.abort) return false;
  if (built.empty || !Object.keys(built.patch).length) return true;

  const { normalized, patch } = built;
  const id = opened.record.id;
  const editor = opened.body.closest('.note-ed');
  const toolbar = $('#ntool');
  opened.pending = true;
  if (!silent) editor.inert = toolbar.inert = true;
  try {
    const refresh = startup?.refresh();
    if (refresh) await refresh.catch(() => {});
    if (draft !== opened || !records) return false;
    const ok = await writeNote(applyNoteMutation(id, opened.record, patch));
    if (!ok || draft !== opened) return false;
    const acknowledged = records.get(String(canonicalId(id)));
    if (!acknowledged) { if (!silent) toast('Сервер не вернул заметку'); return false; }
    opened.record = acknowledged;
    opened.isNew = false;
    opened.title.value = acknowledged.title || '';
    opened.serialized = normalized;
    S.note = encodeURIComponent(acknowledged.id);
    setHead('note', 0);
    if (pinned !== undefined) toast(pinned ? 'Заметка закреплена' : 'Заметка откреплена');
    return true;
  } finally {
    opened.pending = false;
    editor.inert = toolbar.inert = false;
  }
}

function leaveNote(navigate) {
  const opened = draft;
  if (!opened) { navigate(); return; }
  dismissNoteDelete();
  if (opened.body && records) {
    const built = buildNotePatch(opened);
    if (built.abort) return;
    if (!built.empty && Object.keys(built.patch).length) {
      const { id } = opened.record;
      const record = opened.record;
      const { patch } = built;
      setPen(opened, false);
      const blank = NOTES.findIndex(note => note.unsaved && note.id === S.note);
      if (blank >= 0) NOTES.splice(blank, 1);
      draft = null;
      void writeNote(applyNoteMutation(id, record, patch));
      navigate();
      // Navigation already put the list at the top; writing 0 again would only force a full style pass.
      if (opened.list?.top && curId() === 'savedCat' && S.cat === 'notes' && opened.list.query === S.nq && opened.list.folder === filter) {
        $('.screen[data-s="savedCat"]').scrollTop = opened.list.top;
      }
      return;
    }
  }
  finishLeaving(opened, navigate);
}

function finishLeaving(opened, navigate) {
  setPen(opened, false);
  const blank = NOTES.findIndex(note => note.unsaved && note.id === S.note);
  if (blank >= 0) NOTES.splice(blank, 1);
  draft = null;
  navigate();
  // Navigation already put the list at the top; writing 0 again would only force a full style pass.
  if (opened.list?.top && curId() === 'savedCat' && S.cat === 'notes' && opened.list.query === S.nq && opened.list.folder === filter) {
    $('.screen[data-s="savedCat"]').scrollTop = opened.list.top;
  }
}

export async function deleteNoteRecord(id) {
  if (!records || !writeNote) return false;
  const targetId = String(canonicalId(id));
  if (pendingDeletes.has(targetId) || pendingDeletes.has(String(id))) return false;
  pendingDeletes.add(targetId);
  try {
    return await writeNote(next => {
      const resolved = String(canonicalId(id));
      const index = next.notes.findIndex(note => String(note.id) === resolved || String(note.id) === String(id));
      if (index >= 0) next.notes.splice(index, 1);
    });
  } finally {
    pendingDeletes.delete(targetId);
  }
}

function dismissNoteDelete() {
  if (!armed) return;
  armed.card?.classList.remove('note-card-armed', 'note-card-pressing');
  armed.container?.classList.remove('has-note-armed');
  armed.popEl?.remove();
  armed = null;
}

function positionDeletePop(popEl, card) {
  const phoneRect = phone.getBoundingClientRect();
  const cardRect = card.getBoundingClientRect();
  const btnW = popEl.offsetWidth || 118;
  const btnH = popEl.offsetHeight || 42;
  const relLeft = cardRect.left - phoneRect.left;
  const relTop = cardRect.top - phoneRect.top;
  const relBottom = cardRect.bottom - phoneRect.top;
  const left = Math.max(12, Math.min(phoneRect.width - btnW - 12, relLeft + (cardRect.width - btnW) / 2));
  const maxBottom = phoneRect.height - 96;
  let top = relBottom + 8;
  if (top + btnH > maxBottom) top = relTop - btnH - 8;
  top = Math.max(64, Math.min(maxBottom - btnH, top));
  popEl.style.left = `${Math.round(left)}px`;
  popEl.style.top = `${Math.round(top)}px`;
}

function armNoteCard(card, container, noteId) {
  if (!card?.isConnected || !noteId) return;
  dismissNoteDelete();
  card.classList.remove('note-card-pressing');
  card.classList.add('note-card-armed');
  container.classList.add('has-note-armed');
  const popEl = document.createElement('button');
  popEl.type = 'button';
  popEl.className = 'note-del-pop';
  popEl.dataset.noteDelete = '';
  popEl.setAttribute('aria-label', 'Удалить заметку');
  popEl.innerHTML = `${typeof wic === 'function' ? wic().trash : ''}<span>Удалить</span>`;
  phone.append(popEl);
  positionDeletePop(popEl, card);
  armed = { card, container, popEl, noteId };
  if (typeof buzz === 'function') buzz(14);
  if (typeof sfx === 'function') sfx('tick');
  popEl.onclick = event => {
    event.stopPropagation();
    event.preventDefault();
    suppressClickUntil = 0;
    if (typeof buzz === 'function') buzz(12);
    if (typeof sfx === 'function') sfx('whoosh', -1);
    const target = armed;
    const animateCard = target?.card?.isConnected && !reduce;
    dismissNoteDelete();
    if (animateCard) {
      const anim = target.card.animate(
        [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.92)' }],
        { duration: 140, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }
      );
      anim.finished.catch(() => {}).finally(() => { void deleteNoteRecord(noteId); });
    } else {
      void deleteNoteRecord(noteId);
    }
  };
}

export function bindNoteCardHold(container, { selector = '[data-note]', resolveId = card => decodeURIComponent(card.dataset.note) } = {}) {
  if (!container || container.dataset.noteHoldBound === '1') return;
  container.dataset.noteHoldBound = '1';
  let timer = 0;
  let pressed = null;
  let startX = 0;
  let startY = 0;
  let pointerId = null;

  const clear = () => {
    clearTimeout(timer);
    timer = 0;
    pressed?.classList.remove('note-card-pressing');
    pressed = null;
    pointerId = null;
  };

  container.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const card = event.target.closest(selector);
    if (!card || !container.contains(card)) return;
    if (armed) return;
    clear();
    pressed = card;
    pointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    card.classList.add('note-card-pressing');
    timer = setTimeout(() => {
      const target = pressed;
      timer = 0;
      if (!target?.isConnected) { clear(); return; }
      pressed = null;
      pointerId = null;
      suppressClickUntil = performance.now() + 650;
      armNoteCard(target, container, resolveId(target));
    }, HOLD_MS);
  }, { passive: true });

  container.addEventListener('pointermove', event => {
    if (!pressed || event.pointerId !== pointerId) return;
    if (Math.hypot(event.clientX - startX, event.clientY - startY) > MOVE_PX) clear();
  }, { passive: true });

  container.addEventListener('pointerup', clear, { passive: true });
  container.addEventListener('pointercancel', clear, { passive: true });
  container.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') clear();
  }, { passive: true });

  container.addEventListener('contextmenu', event => {
    const card = event.target.closest(selector);
    if (!card || !container.contains(card)) return;
    event.preventDefault();
    clear();
    suppressClickUntil = performance.now() + 650;
    armNoteCard(card, container, resolveId(card));
  });

  container.addEventListener('click', event => {
    if (performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      return;
    }
    if (armed) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      dismissNoteDelete();
    }
  }, true);
}

go = id => {
  dismissNoteDelete();
  if (id === 'note') { if (!draft) openSavedNote(); return; }
  if (curId() === 'note') { leaveNote(() => prototypeGo(id)); return; }
  return prototypeGo(id);
};
pop = () => {
  dismissNoteDelete();
  return curId() === 'note' ? leaveNote(prototypePop) : prototypePop();
};
$('#back').onclick = () => pop();
$('#hAct').onclick = () => {
  if (curId() !== 'note') { prototypeHeadAction(); return; }
  if (draft) void saveDraft(draft, !draft.record.pinned, { silent: false });
};

document.addEventListener('pointerdown', event => {
  if (!armed) return;
  if (event.target.closest?.('[data-note-delete]')) return;
  suppressClickUntil = performance.now() + 450;
  dismissNoteDelete();
}, true);

document.addEventListener('click', event => {
  if (performance.now() >= suppressClickUntil) return;
  if (event.target.closest?.('[data-note-delete]')) return;
  suppressClickUntil = 0;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
}, true);

document.addEventListener('scroll', event => {
  if (armed && event.target?.classList?.contains('screen')) dismissNoteDelete();
}, { capture: true, passive: true });

window.addEventListener('resize', dismissNoteDelete);
window.addEventListener('blur', dismissNoteDelete);

const flushDraftOnHide = () => {
  if (draft && curId() === 'note' && !draft.pending && !draft.uploading && !draft.improving) {
    void saveDraft(draft, undefined, { silent: true });
  }
};
document.addEventListener('visibilitychange', () => {
  dismissNoteDelete();
  if (document.hidden) flushDraftOnHide();
});
window.addEventListener('pagehide', flushDraftOnHide);

document.addEventListener('keydown', event => {
  if (armed && event.key === 'Escape' && !event.defaultPrevented) {
    event.preventDefault();
    event.stopPropagation();
    dismissNoteDelete();
    return;
  }
  if (!draft || curId() !== 'note') return;
  if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); pop(); }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    void saveDraft(draft, undefined, { silent: true });
  }
}, true);

$('#ntool').addEventListener('click', event => {
  const button = event.target.closest('[data-cmd]');
  if (!draft || !button || curId() !== 'note') return;
  const command = button.dataset.cmd;
  if (command === 'pen') {
    event.stopImmediatePropagation();
    setPen(draft, !draft.ink.active);
  } else if (draft.ink.active && ['undo', 'redo'].includes(command)) {
    event.stopImmediatePropagation();
    draft.ink.history(command === 'redo');
  } else if (command === 'img') {
    event.stopImmediatePropagation();
    if (draft.pending || draft.uploading) return;
    setPen(draft, false);
    pictureInput.opened = draft;
    pictureInput.value = '';
    pictureInput.click();
  } else if (draft.ink.active) setPen(draft, false);
}, true);

const pictureInput = document.createElement('input');
pictureInput.type = 'file';
pictureInput.accept = 'image/jpeg,image/png,image/webp';
pictureInput.hidden = true;
document.body.append(pictureInput);
pictureInput.onchange = async () => {
  const file = pictureInput.files[0];
  const opened = pictureInput.opened;
  pictureInput.opened = null;
  if (!file || opened !== draft) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 6 * 1024 * 1024) {
    toast('Выберите PNG, JPEG или WebP до 6 МБ');
    return;
  }
  opened.uploading = true;
  try {
    const bytes = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',', 2)[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    if (draft !== opened) return;
    const url = await window.sorokaUploadNoteImage(bytes, file.type);
    if (draft !== opened || !/^https?:\/\//i.test(url)) return;
    const figure = document.createElement('figure');
    figure.className = 'note-image';
    figure.contentEditable = 'false';
    const image = document.createElement('img');
    image.src = url;
    image.alt = '';
    figure.append(image);
    const paragraph = document.createElement('p');
    paragraph.append(document.createElement('br'));
    const layer = $('.note-ink-layer, .note-ink-data', opened.body);
    opened.body.insertBefore(figure, layer);
    opened.body.insertBefore(paragraph, layer);
    opened.body.dispatchEvent(new Event('input', { bubbles: true }));
  } catch {
    if (draft === opened) toast('Не удалось загрузить изображение');
  } finally { opened.uploading = false; }
};

const improveStyles = ['fix', 'short', 'detail', 'plain', 'formal', 'friendly', 'structure', 'english'];
$('#imenu').addEventListener('click', async event => {
  const button = event.target.closest('[data-im]');
  const opened = draft;
  if (!button || !opened || curId() !== 'note') return;
  event.stopImmediatePropagation();
  const savedRange = window._imenuRange;
  window._imenuRange = null;
  imenu(false);
  if (opened.improving || opened.pending) return;
  const scope = getSelection();
  const selection = (scope.rangeCount && !scope.isCollapsed && opened.body.contains(scope.getRangeAt(0).commonAncestorContainer)
    ? scope.getRangeAt(0).cloneRange() : null) || (savedRange && opened.body.contains(savedRange.commonAncestorContainer) ? savedRange : null);
  const original = serialize(opened.body);
  const text = selection?.toString() || noteInk.unpack(original).body;
  if (!text.trim()) { toast('Введите текст заметки'); return; }
  if (text.length > 12000) { toast('Выделите фрагмент до 12 000 символов'); return; }
  const mode = improveStyles[$$('[data-im]', $('#imenu')).indexOf(button)];
  const star = $('.nstar', $('#ntool'));
  opened.improving = true;
  star.setAttribute('aria-busy', 'true');
  try {
    const result = await window.sorokaImproveNote(text, mode);
    if (draft !== opened) return;
    if (serialize(opened.body) !== original) { toast('Текст изменился. Запустите улучшение ещё раз'); return; }
    const template = document.createElement('template');
    template.innerHTML = renderedBody(result);
    if (selection && opened.body.contains(selection.commonAncestorContainer)) {
      selection.deleteContents();
      selection.insertNode(template.content);
      scope.removeAllRanges();
    } else {
      const currentImages = $$('figure.note-image', opened.body);
      const newImages = new Set($$('img', template.content).map(image => image.src));
      for (const figure of currentImages) {
        if (!newImages.has($('img', figure)?.src)) template.content.append(figure.cloneNode(true));
      }
      const ink = $$('.note-ink-layer, .note-ink-data', opened.body);
      opened.body.replaceChildren(template.content, ...ink);
    }
    opened.body.dispatchEvent(new Event('input', { bubbles: true }));
    toast('Текст обновлён');
  } catch { if (draft === opened) toast('Не удалось улучшить текст'); }
  finally { opened.improving = false; star.removeAttribute('aria-busy'); }
}, true);

const style = document.createElement('style');
style.textContent = `
  #nb { position: relative; }
  #nb .note-ink-layer { position: absolute; inset: 0; width: 100%; pointer-events: none; }
  #nb[data-inking="true"] .note-ink-layer { pointer-events: auto; touch-action: none; }
  #ink { pointer-events: none; }
  .nwrap > .note-ink-tools { display: none; }
  #nb .note-image { margin: 10px 0; }
  #nb .note-image img { display: block; max-width: 100%; border-radius: 16px; }
  .ncard, #recent [data-note-card] { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .ncard.note-card-pressing, #recent [data-note-card].note-card-pressing {
    transform: scale(.965);
    transition: transform .18s cubic-bezier(.22, .61, .36, 1);
  }
  .has-note-armed [data-note]:not(.note-card-armed),
  .has-note-armed [data-note-card]:not(.note-card-armed) {
    opacity: .48;
    transition: opacity .18s ease;
  }
  .ncard.note-card-armed, #recent [data-note-card].note-card-armed {
    position: relative;
    z-index: 2;
    transform: scale(1.025);
    box-shadow: inset 0 1px 0 rgba(255,255,255,.28), 0 0 0 1.5px rgba(255,96,112,.58), 0 18px 40px rgba(0,0,0,.52);
    transition: transform .2s cubic-bezier(.19,1,.22,1), opacity .18s ease;
  }
  .note-del-pop {
    position: absolute;
    z-index: 44;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 42px;
    padding: 0 16px;
    border-radius: 999px;
    border: 1px solid rgba(255,120,136,.42);
    background: linear-gradient(170deg, rgba(164,34,54,.96), rgba(92,16,30,.98));
    color: #fff;
    font: 600 13.5px/1 var(--font, Manrope, sans-serif);
    letter-spacing: -.01em;
    box-shadow: inset 0 1px 0 rgba(255,255,255,.24), 0 12px 28px rgba(0,0,0,.48);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    animation: noteDelIn .18s cubic-bezier(.19,1,.22,1);
    transform-origin: 50% 0%;
  }
  .note-del-pop svg { width: 16px; height: 16px; flex: none; }
  .note-del-pop:active { transform: scale(.94); }
  @keyframes noteDelIn {
    from { opacity: 0; transform: translateY(-6px) scale(.92); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
`;
document.head.append(style);
