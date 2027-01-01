'use strict';
/* Saved data, kept short because it also travels in share links:
   list = { id, n: name, goal: cents, items }
   item = { id, n: name, q: units or grams, u: 'un' | 'kg', p: cents or null, c: in cart, ct: time it went in } */

/* ---------- Numbers: money in whole cents, weight in whole grams ---------- */
const $ = id => document.getElementById(id);
const amountText = cents => { const s = String(Math.abs(cents)).padStart(3, '0'); return s.slice(0, -2) + t('decimal') + s.slice(-2); };
const euro = cents => t('money', amountText(cents));
const euroShort = cents => cents % 100 ? euro(cents) : t('money', cents / 100);

/* Reads "1,99", "1.99" or "2" with up to `decimals` places, without floating point */
function parseDecimal(text, decimals) {
  const match = String(text).replace(/[€\s\u00a0]/g, '').replace(',', '.').match(/^(\d{0,6})(?:\.(\d*))?$/);
  if (!match || (!match[1] && !match[2])) return null;
  const fraction = match[2] || '';
  if (fraction.length > decimals && /[1-9]/.test(fraction.slice(decimals))) return null;
  return Number((match[1] || '0') + fraction.slice(0, decimals).padEnd(decimals, '0'));
}
const kgText = grams => { const [whole, fraction] = (grams / 1000).toFixed(3).split('.'); return whole + (+fraction ? t('decimal') + fraction : ''); };
const quantityText = item => item.u === 'kg' ? kgText(item.q) : String(item.q);

/* Each line is rounded to the cent */
const lineTotal = item => item.p == null ? 0 : item.u === 'kg' ? Math.round(item.p * item.q / 1000) : item.p * item.q;
function totalsOf(list) {
  const totals = { cart: 0, all: 0, unpriced: 0 };
  for (const item of list.items) {
    const value = lineTotal(item);
    totals.all += value;
    if (item.c) totals.cart += value;
    if (item.p == null) totals.unpriced++;
  }
  return totals;
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const nameKey = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() || name;

/* ---------- Storage: everything in localStorage, saved on every change ---------- */
const STORAGE_KEY = 'compras-dados-v1'; // do not rename: people already have lists saved under it
const DEFAULT_GOAL = 10000;
const QUICK_GOALS = [10000, 12000];
const MAX_QUANTITY = 9999999; // units or grams
const isObject = x => x && typeof x === 'object' && !Array.isArray(x);
const isInt = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;

/* Checks everything that comes from outside (link, file or storage) */
function cleanItem(raw) {
  if (!isObject(raw) || typeof raw.n !== 'string' || !raw.n.trim()) return null;
  const u = raw.u === 'kg' ? 'kg' : 'un', p = isInt(raw.p, 99999999) ? raw.p : null;
  return { id: newId(), n: raw.n.trim().slice(0, 120), q: isInt(raw.q, MAX_QUANTITY) && raw.q > 0 ? raw.q : u === 'kg' ? 1000 : 1, u, p, c: !!raw.c && p != null, ct: isInt(raw.ct, 1e15) ? raw.ct : 0 };
}
function cleanList(raw) {
  if (!isObject(raw) || !Array.isArray(raw.items)) return null;
  return { id: newId(), n: (typeof raw.n === 'string' && raw.n.trim() || t('fallbackListName')).slice(0, 80), goal: isInt(raw.goal, 99999999) && raw.goal > 0 ? raw.goal : DEFAULT_GOAL, items: raw.items.slice(0, 1000).map(cleanItem).filter(Boolean) };
}
function cleanMemory(raw) {
  const memory = Object.create(null);
  if (isObject(raw)) for (const value of Object.values(raw)) { const item = cleanItem(value); if (item) memory[nameKey(item.n)] = { n: item.n, u: item.u, p: item.p }; }
  return memory;
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(STORAGE_KEY); } catch {}
  if (raw) try {
    const data = JSON.parse(raw);
    if (Array.isArray(data.lists)) return {
      lists: data.lists.map(old => { const list = cleanList(old); if (list && typeof old.id === 'string') list.id = old.id; return list; }).filter(Boolean),
      mem: cleanMemory(data.mem), cur: data.cur || null,
    };
  } catch { try { localStorage.setItem(STORAGE_KEY + '-damaged', raw); } catch {} }
  return { lists: [], mem: cleanMemory(), cur: null };
}
/* lists: all lists; mem: last price of each product; cur: id of the open list */
let state = load(), saveFailed = false;
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, lists: state.lists, mem: state.mem, cur: state.cur })); saveFailed = false; } catch { saveFailed = true; }
}
const currentList = () => state.lists.find(list => list.id === state.cur);
const remember = item => { const key = nameKey(item.n); state.mem[key] = { n: item.n, u: item.u, p: item.p ?? state.mem[key]?.p ?? null }; };
const commit = () => { save(); render(); };

/* ---------- Drawing. Names always go in as text (textContent), never as HTML ---------- */
function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'onClick') e.addEventListener('click', value);
    else if (key in e && key !== 'list') e[key] = value;
    else e.setAttribute(key, value);
  }
  e.append(...children.filter(child => child != null));
  return e;
}
const SVG_NS = 'http://www.w3.org/2000/svg';
function icon(pathData) {
  const svg = document.createElementNS(SVG_NS, 'svg'), path = document.createElementNS(SVG_NS, 'path');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'stroke'); path.setAttribute('d', pathData);
  svg.append(path); return svg;
}
const MENU_ICONS = {
  newTrip: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5', share: 'M12 15V4M8 7.5L12 3.5l4 4M5 12v7h14v-7', goal: 'M5 21V4h12l-2.5 4L17 12H5',
  rename: 'M4 20l1-5L16 4l4 4L9 19z', duplicate: 'M9 9h11v11H9zM5 15H4V4h11v1', remove: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  save: 'M12 4v11M8 11.5l4 4 4-4M5 20h14', load: 'M12 15V4M8 7.5L12 3.5l4 4M5 20h14', install: 'M7 3h10v18H7zM11 18h2',
};
const CHECK_ICON = 'M4 13l5 5L20 6', PENCIL_ICON = 'M4 20l1-5L16 4l4 4L9 19z', DOTS_ICON = 'M12 5h.01M12 12h.01M12 19h.01';

function itemRow(item) {
  const isWeight = item.u === 'kg';
  const meta = item.p == null
    ? el('span', { className: 'item-meta' }, `${quantityText(item)} ${isWeight ? 'kg' : t('units')} · `, el('em', { textContent: t('noPrice') }))
    : el('span', { className: 'item-meta', textContent: `${quantityText(item)}${isWeight ? ' kg' : ''} × ${euro(item.p)}` });
  const price = item.p == null ? null : el('b', { className: 'item-price number', textContent: euro(lineTotal(item)) });
  return el('li', { className: item.c ? 'in-cart' : '', id: 'item-' + item.id },
    el('button', { className: 'mark', id: 'mark-' + item.id, 'aria-pressed': item.c, onClick: () => toggle(item.id) },
      el('span', { className: 'check' }, icon(CHECK_ICON)), el('span', { className: 'item-text' }, el('span', { className: 'item-name', textContent: item.n }), el('span', { className: 'item-line' }, meta, price))),
    el('button', { className: 'edit', id: 'edit-' + item.id, 'aria-label': t('edit', item.n), onClick: () => itemPanel(item.id) }, icon(PENCIL_ICON)));
}
function listRow(list) {
  const { cart } = totalsOf(list);
  return el('li', {},
    el('button', { className: 'list-link', onClick: () => openList(list.id) }, el('strong', { textContent: list.n }),
      el('span', { className: 'list-line' }, el('b', { className: 'number', textContent: euro(cart) }), el('span', { textContent: t('ofGoal', euroShort(list.goal)) }), el('span', { className: 'count', textContent: t('products', list.items.length) })),
      el('span', { className: 'bar' + (cart >= list.goal ? ' full' : '') }, el('i', { style: `width:${goalPercent(cart, list)}%` }))),
    el('button', { className: 'icon-button', 'aria-label': t('optionsFor', list.n), onClick: () => listMenu(list.id) }, icon(DOTS_ICON)));
}

const goalPercent = (cart, list) => Math.min(100, cart / list.goal * 100);

let announce = false; // stay quiet the first time a list is drawn
function render() {
  const list = currentList(), focusedId = document.activeElement?.id;
  document.querySelector('meta[name=theme-color]').content = list && totalsOf(list).cart >= list.goal ? '#0a6335' : '#4b1858'; // same as the header
  $('home').hidden = !!list; $('shop').hidden = !list;
  document.querySelectorAll('.warning').forEach(e => { e.hidden = !saveFailed; });
  if (list) renderShop(list); else { announce = false; renderHome(); }
  if (/^(mark|edit)-/.test(focusedId || '')) $(focusedId)?.focus({ preventScroll: true });
  layout();
}
function renderHome() {
  $('noLists').hidden = !!state.lists.length;
  $('lists').replaceChildren(...state.lists.map(listRow));
}
function renderShop(list) {
  const totals = totalsOf(list), reached = totals.cart >= list.goal;
  $('listName').textContent = list.n;
  $('total').textContent = euro(totals.cart);
  $('remaining').textContent = reached ? t('goalReached') : t('remaining', euro(list.goal - totals.cart), euroShort(list.goal));
  $('shopHeader').classList.toggle('goal-reached', reached);
  document.querySelector('#progress i').style.width = goalPercent(totals.cart, list) + '%';
  $('estimate').textContent = list.items.length ? t('estimate', euro(totals.all), totals.unpriced) : t('goalIs', euroShort(list.goal));
  if (announce) $('liveRegion').textContent = `${t('totalSpoken', euro(totals.cart))} ${$('remaining').textContent}`;
  announce = true;
  const pending = list.items.filter(item => !item.c), inCart = list.items.filter(item => item.c).sort((a, b) => b.ct - a.ct);
  $('pendingItems').replaceChildren(...pending.map(itemRow)); $('cartItems').replaceChildren(...inCart.map(itemRow));
  $('pendingSection').hidden = !pending.length; $('cartSection').hidden = !inCart.length; $('noItems').hidden = !!list.items.length;
  for (const [id, text, n] of [['pendingHeading', t('pending'), pending.length], ['cartHeading', t('inCart'), inCart.length]]) $(id).replaceChildren(text + ' ', el('span', { className: 'badge', textContent: n }));
}

/* ---------- Height: the app only takes the space the keyboard leaves free ---------- */
function layout() {
  const viewport = window.visualViewport, height = viewport ? viewport.height : innerHeight;
  if (viewport && viewport.scale > 1.05) return; // the person zoomed in with their fingers
  const app = $('app'), screen = currentList() ? $('shop') : $('home');
  app.style.setProperty('--app-height', height + 'px'); app.style.top = (viewport ? viewport.offsetTop : 0) + 'px';
  app.classList.toggle('keyboard-open', height < 480 && !!document.activeElement?.matches('input'));
  app.style.setProperty('--header-height', screen.querySelector('header').offsetHeight + 'px');
  app.style.setProperty('--footer-height', screen.querySelector('footer').offsetHeight + 'px');
}
window.visualViewport?.addEventListener('resize', layout); window.visualViewport?.addEventListener('scroll', layout);
addEventListener('resize', layout); addEventListener('focusin', layout); addEventListener('focusout', () => setTimeout(layout));

/* ---------- Short messages, with an optional action such as "Undo" ---------- */
let toastTimer;
function toast(text, actionLabel, action, duration = 7000) {
  const box = $('toast'), [message, button] = box.children;
  message.textContent = text; button.textContent = actionLabel || ''; button.hidden = !actionLabel;
  button.onclick = () => { box.hidden = true; action(); };
  box.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => box.hidden = true, duration);
}

/* ---------- Navigation: the phone's back button closes the panel or returns to the lists.
   history.state.depth: 0 = lists, 1 = one list, 2 = panel ---------- */
let onPanelClose = null, returnFocusTo = null;
const isPanelOpen = () => !$('overlay').hidden;

/* What can be tapped behind the panel. Forms block everything; the help and the menus leave the header working.
   panelKind: 'help', 'home-menu', 'list-menu' or null; redrawPanel draws the same panel again in another language */
let panelKind = null, redrawPanel = null;
function setBackground(screenBlocked, contentBlocked) {
  for (const screen of [$('home'), $('shop')]) {
    screen.inert = screenBlocked;
    screen.querySelectorAll('main, footer').forEach(part => { part.inert = contentBlocked; });
  }
  $('panel').setAttribute('aria-modal', screenBlocked);
  document.querySelectorAll('[data-help]').forEach(e => e.setAttribute('aria-expanded', panelKind === 'help'));
  $('homeMenu').setAttribute('aria-expanded', panelKind === 'home-menu');
  $('listMenu').setAttribute('aria-expanded', panelKind === 'list-menu');
}
function keepHeaderWorking(kind, redraw) { panelKind = kind; redrawPanel = redraw; setBackground(false, true); }
function hidePanel() {
  if (!isPanelOpen()) return;
  const callback = onPanelClose; onPanelClose = null;
  if (document.activeElement?.matches('input')) document.activeElement.blur();
  $('overlay').hidden = true; panelKind = redrawPanel = null; setBackground(false, false);
  callback?.();
  if (returnFocusTo) $(returnFocusTo)?.focus({ preventScroll: true });
}
function closePanel() { if (isPanelOpen()) { hidePanel(); history.back(); } }
function openPanel(title, ...children) {
  if (isPanelOpen()) { const callback = onPanelClose; onPanelClose = null; callback?.(); }
  else {
    // the keyboard only opens when the person taps a field, so never go back to a field by itself
    returnFocusTo = document.activeElement?.matches('input') ? null : document.activeElement?.id;
    history.pushState({ depth: 2 }, '');
  }
  $('toast').hidden = true;
  $('panel').replaceChildren(el('h3', { id: 'panelTitle', textContent: title }), ...children.filter(Boolean));
  $('panel').scrollTop = 0; $('overlay').hidden = false; panelKind = redrawPanel = null; setBackground(true, true); $('panel').focus({ preventScroll: true }); layout();
}
function openList(id) {
  if (isPanelOpen()) { hidePanel(); history.replaceState({ depth: 1 }, ''); } else history.pushState({ depth: 1 }, '');
  state.cur = id; $('addInput').value = ''; updateSuggestions(); commit(); $('shopBody').scrollTop = 0;
}
addEventListener('popstate', event => {
  const depth = event.state?.depth ?? 0;
  if (depth < 2) hidePanel();
  if (depth < 1 && state.cur) { state.cur = null; $('toast').hidden = true; commit(); }
});
$('back').onclick = () => history.go(isPanelOpen() ? -2 : -1);
/* With the keyboard open, losing the focus would move the panel in the middle of a tap and the tap would be lost */
$('panel').addEventListener('mousedown', event => { if (event.target.closest('button') && document.activeElement?.matches('input')) event.preventDefault(); });
$('overlay').addEventListener('click', event => { if (event.target === $('overlay')) closePanel(); });
addEventListener('keydown', event => { if (event.key === 'Escape') closePanel(); });

/* ---------- Panel building blocks ---------- */
const button = (className, text, onClick) => el('button', { type: 'button', className, textContent: text, onClick });
const paragraph = text => el('p', { textContent: text });
const stacked = (...children) => el('div', { className: 'stacked' }, ...children);
const closeButton = (text = t('close')) => stacked(button('secondary', text, closePanel));
function confirmPanel(title, text, confirmText, onConfirm, isDangerous) {
  openPanel(title, paragraph(text), button(isDangerous ? 'accent' : 'primary', confirmText, onConfirm), closeButton(t('cancel')));
}
function menuPanel(title, entries) {
  openPanel(title, el('div', { className: 'menu' }, ...entries.filter(Boolean).map(([iconName, text, action, className]) =>
    el('button', { type: 'button', className: className || '', onClick: action }, icon(MENU_ICONS[iconName]), el('span', { textContent: text })))), closeButton());
}
/* `onSubmit` returns an error message, or nothing when all is well */
function formPanel(title, fields, submitText, onSubmit) {
  const error = el('p', { className: 'error', role: 'alert', hidden: true });
  const form = el('form', { noValidate: true }, ...fields, error, el('div', { className: 'panel-actions' }, el('button', { className: 'primary', textContent: submitText })), closeButton(t('cancel')));
  form.onsubmit = event => { event.preventDefault(); const message = onSubmit(); if (message) { error.textContent = message; error.hidden = false; } };
  openPanel(title, form);
}

/* ---------- Lists ---------- */
function freeName(name) {
  const taken = new Set(state.lists.map(list => list.n));
  if (!taken.has(name)) return name;
  let n = 2; while (taken.has(`${name} (${n})`)) n++;
  return `${name} (${n})`;
}
function goalField(initial) {
  let selected = initial;
  const other = el('input', { id: 'otherGoal', inputMode: 'decimal', autocomplete: 'off', placeholder: t('otherAmountHint'), value: QUICK_GOALS.includes(initial) ? '' : amountText(initial) });
  const buttons = QUICK_GOALS.map(goal => button('', euroShort(goal), () => { selected = goal; other.value = ''; update(); }));
  const update = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', !other.value.trim() && selected === QUICK_GOALS[i]));
  other.oninput = update; update();
  return {
    element: el('div', {}, el('label', {}, t('goal')), el('div', { className: 'segmented' }, ...buttons), el('label', { style: 'margin-top:10px' }, t('otherAmount'), other)),
    read: () => other.value.trim() ? parseDecimal(other.value, 2) || null : selected,
  };
}
function newListPanel() {
  const date = new Date().toLocaleDateString(t('locale'), { day: 'numeric', month: 'long' });
  const name = el('input', { id: 'newListName', value: freeName(t('defaultListName', date)), maxLength: 80, autocomplete: 'off' }), goal = goalField(DEFAULT_GOAL);
  formPanel(t('newList'), [el('label', { style: 'margin-bottom:12px' }, t('name'), name), goal.element], t('createList'), () => {
    const amount = goal.read(); if (!amount) return t('badGoal');
    const list = { id: newId(), n: name.value.trim() || t('fallbackListName'), goal: amount, items: [] };
    state.lists.unshift(list); openList(list.id);
  });
}
function goalPanel(list) {
  const goal = goalField(list.goal);
  formPanel(t('goal'), [goal.element], t('save'), () => { const amount = goal.read(); if (!amount) return t('badGoal'); list.goal = amount; commit(); closePanel(); });
}
function renamePanel(list) {
  const name = el('input', { id: 'renameInput', value: list.n, maxLength: 80, autocomplete: 'off' });
  formPanel(t('rename'), [el('label', { style: 'margin-bottom:12px' }, t('listName'), name)], t('save'), () => { if (!name.value.trim()) return t('nameMissing'); list.n = name.value.trim(); commit(); closePanel(); });
}
/* Unticks everything but keeps products and prices */
function startNewTrip(list) {
  const tickedIds = list.items.filter(item => item.c).map(item => item.id);
  list.items.forEach(item => item.c = false); commit(); closePanel();
  toast(t('allUnmarked'), t('undo'), () => { list.items.forEach(item => { if (tickedIds.includes(item.id) && item.p != null) item.c = true; }); commit(); });
}
function duplicateList(list) {
  const copy = cleanList(list);
  copy.n = freeName(t('copyName', list.n.slice(0, 68))); copy.items.forEach(item => item.c = false);
  state.lists.splice(state.lists.indexOf(list) + 1, 0, copy); commit(); closePanel();
  toast(t('created', copy.n), t('open'), () => { if (state.cur) { state.cur = copy.id; $('shopBody').scrollTop = 0; commit(); } else openList(copy.id); });
}
function deleteListPanel(list) {
  confirmPanel(t('deleteListTitle', list.n), t('deleteListText', list.items.length), t('delete'), () => {
    const wasOpen = state.cur === list.id;
    state.lists = state.lists.filter(other => other !== list); state.cur = null; commit(); hidePanel(); history.go(wasOpen ? -2 : -1);
  }, true);
}
function listMenu(id) {
  const list = state.lists.find(other => other.id === id);
  menuPanel(list.n, [
    list.items.some(item => item.c) && ['newTrip', t('newTrip'), () => startNewTrip(list)],
    ['share', t('shareByLink'), () => sharePanel(list)],
    ['goal', t('changeGoalLabel'), () => goalPanel(list)],
    ['rename', t('rename'), () => renamePanel(list)],
    ['duplicate', t('duplicate'), () => duplicateList(list)],
    ['remove', t('deleteList'), () => deleteListPanel(list), 'danger'],
  ]);
  keepHeaderWorking('list-menu', () => listMenu(id));
}
$('newList').onclick = newListPanel;
$('listMenu').onclick = () => panelKind === 'list-menu' ? closePanel() : listMenu(state.cur);
$('summary').onclick = () => goalPanel(currentList());
$('newTrip').onclick = () => startNewTrip(currentList());

/* ---------- Products ---------- */
const findItem = id => currentList()?.items.find(item => item.id === id);
function toggle(id) {
  const item = findItem(id); if (!item) return;
  if (item.c) { item.c = false; commit(); }
  else if (item.p == null) pricePanel(item, () => putInCart(item));
  else putInCart(item);
}
function putInCart(item) { item.c = true; item.ct = Date.now(); remember(item); commit(); }
function highlight(id) {
  const row = $('item-' + id); if (!row) return;
  row.scrollIntoView({ block: 'center' }); row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 1600);
}

/* Unit, quantity or weight, and price. `onChange` only gets valid values (price may be null) */
function itemFields(item, onChange) {
  let unit = item.u;
  const quantityDecimals = () => unit === 'kg' ? 3 : 0;
  const quantity = el('input', { id: 'quantityInput', inputMode: 'decimal', autocomplete: 'off', value: quantityText(item) });
  const price = el('input', { id: 'priceInput', inputMode: 'decimal', autocomplete: 'off', enterKeyHint: 'done', placeholder: amountText(0), value: item.p == null ? '' : amountText(item.p) });
  const quantityLabel = el('label', { htmlFor: 'quantityInput' }), priceLabel = el('label', { htmlFor: 'priceInput' }), result = el('b', { className: 'number' });
  const units = ['un', 'kg'];
  const unitButtons = units.map(u => button('', t(u === 'kg' ? 'byWeight' : 'byUnit'), () => { if (unit === u) return; unit = u; quantity.value = '1'; update(); }));

  const readQuantity = () => { const q = parseDecimal(quantity.value, quantityDecimals()); return q <= MAX_QUANTITY ? q : null; };
  const read = () => ({ u: unit, q: readQuantity(), p: price.value.trim() ? parseDecimal(price.value, 2) : null });
  const errorIn = priceRequired => {
    const values = read();
    quantity.setAttribute('aria-invalid', !values.q); price.setAttribute('aria-invalid', false);
    if (!values.q) return t(unit === 'kg' ? 'badWeight' : 'badQuantity');
    const problem = values.p != null ? '' : price.value.trim() ? t('badPrice') : priceRequired ? t('priceMissing') : '';
    price.setAttribute('aria-invalid', !!problem);
    return problem;
  };
  const update = () => {
    unitButtons.forEach((b, i) => b.setAttribute('aria-pressed', unit === units[i]));
    quantityLabel.textContent = t(unit === 'kg' ? 'weight' : 'quantity'); priceLabel.textContent = t(unit === 'kg' ? 'pricePerKg' : 'priceEach');
    const values = read();
    result.textContent = values.q && values.p != null ? euro(lineTotal(values)) : '—';
    if (values.q && (values.p != null || !price.value.trim())) onChange?.(values);
  };
  const step = direction => () => {
    const size = unit === 'kg' ? 100 : 1, now = parseDecimal(quantity.value, quantityDecimals()) || 0;
    quantity.value = quantityText({ u: unit, q: Math.min(999999, Math.max(size, now + direction * size)) }); update();
  };
  quantity.oninput = price.oninput = update; quantity.onfocus = () => quantity.select(); price.onfocus = () => price.select();
  const minus = button('', '−', step(-1)), plus = button('', '+', step(1));
  minus.setAttribute('aria-label', t('less')); plus.setAttribute('aria-label', t('more'));
  update();
  return {
    read, errorIn,
    elements: [
      el('div', { className: 'segmented', role: 'group', 'aria-label': t('soldBy') }, ...unitButtons),
      el('div', { className: 'field-row' }, el('div', {}, quantityLabel, el('div', { className: 'stepper' }, minus, quantity, plus)), el('div', {}, priceLabel, price)),
      el('div', { className: 'line-total' }, el('span', { textContent: t('lineTotal') }), result),
    ],
  };
}
/* The price is missing: ask for it first, tick the product after */
function pricePanel(item, onDone) {
  const fields = itemFields(item);
  formPanel(item.n, fields.elements, t('putInCart'), () => { const error = fields.errorIn(true); if (error) return error; Object.assign(item, fields.read()); onDone(); closePanel(); });
}
/* Editing: every change is saved at once and the total follows */
function itemPanel(id) {
  const item = findItem(id); if (!item) return;
  const fields = itemFields(item, values => { if (values.u !== item.u || values.q !== item.q || values.p !== item.p) { Object.assign(item, values); commit(); } });
  const name = el('input', { id: 'nameInput', value: item.n, maxLength: 120, autocomplete: 'off' });
  name.oninput = () => { if (name.value.trim()) { item.n = name.value.trim(); $('panelTitle').textContent = item.n; commit(); } };
  const error = el('p', { className: 'error', role: 'alert', hidden: true });
  const form = el('form', { noValidate: true }, ...fields.elements, error, el('label', {}, t('name'), name),
    el('div', { className: 'panel-actions' }, el('button', { className: 'primary', textContent: t('done') })),
    stacked(button('secondary danger', t('deleteProduct'), () => deleteItem(item))));
  form.onsubmit = event => { event.preventDefault(); const message = fields.errorIn(false); if (message) { error.textContent = message; error.hidden = false; } else closePanel(); };
  openPanel(item.n, form);
  onPanelClose = () => { remember(item); if (item.c && item.p == null) { item.c = false; toast(t('leftCartNoPrice', item.n)); } commit(); };
}
function deleteItem(item) {
  const list = currentList(), index = list.items.indexOf(item);
  onPanelClose = null; list.items.splice(index, 1); commit(); closePanel();
  toast(t('deleted', item.n), t('undo'), () => { list.items.splice(index, 0, item); commit(); highlight(item.id); });
}

/* Quick add: "milk", "6 milk", "milk x6", "1.5 kg oranges", "500 g ham" (in either language) */
function parseEntry(text) {
  text = text.replace(/\s+/g, ' ').trim();
  let q = null, u = null, match;
  if ((match = text.match(/^(\d+(?:[.,]\d+)?) ?(kg|g) (?:(?:de|of) )?(.+)$/i)) && (q = parseDecimal(match[1], match[2].toLowerCase() === 'g' ? 0 : 3)) && q <= MAX_QUANTITY) { u = 'kg'; text = match[3]; }
  else if ((match = text.match(/^([1-9]\d{0,2}) ?x? (.+)$/i)) && !/^(l|lt|ml|cl|kg|g)\b/i.test(match[2])) { q = +match[1]; text = match[2]; }
  else if (match = text.match(/^(.+?) x ?([1-9]\d{0,2})$/i)) { q = +match[2]; text = match[1]; }
  if (q > MAX_QUANTITY) q = null;
  return text ? { n: (text[0].toUpperCase() + text.slice(1)).slice(0, 120), q, u } : null;
}
/* The add field keeps the focus it has: an open keyboard stays open to add several products, a closed one stays closed */
function addItem(entry, toCart) {
  if (!entry) return;
  const input = $('addInput'), list = currentList(), key = nameKey(entry.n), existing = list.items.find(item => nameKey(item.n) === key);
  const clearInput = () => { input.value = ''; updateSuggestions(); };
  if (existing) {
    clearInput(); input.blur();
    if (toCart && !existing.c) { toggle(existing.id); if (existing.c) toast(t('movedToCart', existing.n)); return; }
    toast(t('alreadyThere', existing.n, existing.c), t('change'), () => itemPanel(existing.id)); return highlight(existing.id);
  }
  const known = state.mem[key], u = entry.u || (entry.q ? 'un' : known?.u) || 'un';
  const item = { id: newId(), n: entry.n, q: entry.q || (u === 'kg' ? 1000 : 1), u, p: known && known.u === u ? known.p : null, c: false, ct: 0 };
  const store = () => { list.items.push(item); remember(item); clearInput(); };
  if (!toCart) { store(); commit(); return $('item-' + item.id)?.scrollIntoView({ block: 'nearest' }); }
  input.blur();
  if (item.p == null || u === 'kg') pricePanel(item, () => { store(); putInCart(item); }); // cancelling keeps what was typed
  else { store(); putInCart(item); toast(t('addedToCart', item.n)); }
}
/* The shop catalogue (js/products.js) ready to search: [key, name] in the order it was written */
const catalogues = {};
const catalogue = () => catalogues[language] ??= CATALOGUE_TEXT[language].split(/[,\n]/).map(name => name.trim()).filter(Boolean).map(name => [nameKey(name), name]);

/* Names where each typed word starts a word. Order: the exact name, names that start with the text, the rest;
   within each group, products this person already bought come before the catalogue */
const MAX_SUGGESTIONS = 6;
function searchProducts(name) {
  const key = nameKey(name), typed = key.split(' ');
  const rank = known => known === key ? 0 : known.startsWith(key) ? 1 : key.length > 1 && typed.every(word => known.split(' ').some(part => part.startsWith(word))) ? 2 : 3;
  return [...Object.entries(state.mem), ...catalogue().filter(([known]) => !state.mem[known]).map(([known, n]) => [known, { n, u: 'un', p: null }])]
    .map(([known, product]) => ({ known, product, rank: rank(known) })).filter(match => match.rank < 3)
    .sort((a, b) => a.rank - b.rank).slice(0, MAX_SUGGESTIONS);
}
/* The letters already typed stay light and the ones the app completes are bold */
function completedName(name, text) {
  const typed = nameKey(text).split(' ');
  return name.split(/([ -])/).flatMap(word => {
    const start = typed.filter(part => nameKey(word).startsWith(part)).sort((a, b) => b.length - a.length)[0]?.length || 0;
    return [word.slice(0, start), el('b', { textContent: word.slice(start) })];
  });
}
function updateSuggestions() {
  const text = $('addInput').value, entry = parseEntry(text), matches = entry ? searchProducts(entry.n) : [];
  const onList = new Set(currentList()?.items.map(item => nameKey(item.n)));
  $('suggestions').replaceChildren(...matches.map(({ known, product }) => {
    const price = product.p == null ? null : el('span', { className: 'known-price', textContent: euro(product.p) + (product.u === 'kg' ? '/kg' : '') });
    const suggestion = el('button', { type: 'button', className: onList.has(known) ? 'on-list' : '', onClick: () => addItem({ n: product.n, q: entry.q, u: entry.u }, false) },
      onList.has(known) ? icon(CHECK_ICON) : null, el('span', { className: 'name' }, ...completedName(product.n, entry.n)), price);
    suggestion.onmousedown = event => event.preventDefault();
    return suggestion;
  }));
  $('suggestions').classList.toggle('visible', !!matches.length); $('addForm').classList.toggle('typing', !!text.trim()); layout();
}
$('addInput').oninput = updateSuggestions;
$('addForm').onsubmit = event => { event.preventDefault(); addItem(parseEntry($('addInput').value), false); };
$('addToCart').onclick = () => addItem(parseEntry($('addInput').value), true);
$('addButtons').onmousedown = event => event.preventDefault(); // keep the keyboard open until the tap counts

/* ---------- Share links: the data only travels in the # fragment, never to a server ---------- */
const LINK_PREFIX = '#lista='; // do not rename: links already sent use it
const toBase64 = text => btoa(Array.from(new TextEncoder().encode(text), byte => String.fromCharCode(byte)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64 = text => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0)));
const linkTo = list => location.href.split('#')[0] + LINK_PREFIX + toBase64(JSON.stringify([1, list.n, list.goal, list.items.map(item => [item.n, item.q, item.u === 'kg' ? 1 : 0, item.p])]));
function readLink(text) {
  try {
    const [version, n, goal, items] = JSON.parse(fromBase64(String(text).match(/#lista=([\w-]+)/)[1]));
    if (version !== 1 || !Array.isArray(items)) return null;
    return cleanList({ n, goal, items: items.map(row => Array.isArray(row) ? { n: row[0], q: row[1], u: row[2] ? 'kg' : 'un', p: row[3] } : null) });
  } catch { return null; }
}
function sharePanel(list) {
  const url = linkTo(list), box = el('input', { id: 'shareLink', readOnly: true, value: url });
  const copy = async () => { try { await navigator.clipboard.writeText(url); closePanel(); toast(t('linkCopied')); } catch { box.focus(); box.select(); } };
  const send = () => navigator.share({ title: list.n, text: t('shareMessage', list.n), url }).then(closePanel, () => {});
  openPanel(t('shareList'), paragraph(t('shareText')),
    navigator.share && button('primary', t('send'), send),
    stacked(button(navigator.share ? 'secondary' : 'primary', t('copyLink'), copy)),
    el('label', { style: 'margin-top:12px' }, t('link'), box), closeButton());
}
const isApple = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const isInstalled = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/* Always asks before saving a list that came from a link */
function offerList(list, openedFromLink) {
  if (!list) return openPanel(t('badLinkTitle'), paragraph(t('badLinkText')), closeButton());
  openPanel(t('keepListTitle'), paragraph(t('keepListText', list.n, list.items.length, euroShort(list.goal))),
    openedFromLink && isApple && !isInstalled && paragraph(t('iphoneLinkHint')),
    button('primary', t('keepList'), () => {
      list.n = freeName(list.n); state.lists.unshift(list);
      list.items.forEach(item => { if (!state.mem[nameKey(item.n)]) remember(item); });
      openList(list.id);
    }), closeButton(t('notNow')));
}
function pasteLinkPanel() {
  const input = el('input', { id: 'pasteLink', autocomplete: 'off', placeholder: t('pasteHere'), style: 'margin-bottom:10px' });
  formPanel(t('openLink'), [paragraph(t('openLinkText')), input], t('open'), () => { const list = readLink(input.value); if (!list) return t('linkHasNoList'); offerList(list); });
}

/* ---------- Backup ---------- */
async function exportBackup() {
  const now = new Date(), day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const fileName = `${t('backupFileName')}-${day}.json`;
  const blob = new Blob([JSON.stringify({ app: 'compras', v: 1, lists: state.lists, mem: state.mem }, null, 1)], { type: 'application/json' });
  if (isApple) try {
    const file = new File([blob], fileName, { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return closePanel(); }
  } catch (error) { if (error.name === 'AbortError') return; }
  const link = el('a', { href: URL.createObjectURL(blob), download: fileName });
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  closePanel(); toast(t('backupSaved'));
}
/* Adds the lists in the file; never replaces the ones already here */
$('backupFile').onchange = async event => {
  const file = event.target.files[0]; if (!file) return;
  let data; try { data = JSON.parse(await file.text()); } catch {}
  event.target.value = '';
  const lists = data?.app === 'compras' && Array.isArray(data.lists) ? data.lists.map(cleanList).filter(Boolean) : null;
  if (!lists) return openPanel(t('badFileTitle'), paragraph(t('badFileText')), closeButton());
  confirmPanel(t('importTitle'), t('importText', lists.length), t('import'), () => {
    lists.forEach(list => { list.n = freeName(list.n); state.lists.push(list); });
    state.mem = Object.assign(cleanMemory(data.mem), state.mem); commit(); closePanel(); toast(t('imported', lists.length));
  });
};

/* ---------- Main menu, language and install ---------- */
const CACHE_PREFIX = 'compras-'; // same as in sw.js
$('homeMenu').onclick = () => panelKind === 'home-menu' ? closePanel() : homeMenu();
async function homeMenu() {
  menuPanel(t('options'), [
    ['link', t('openLink'), pasteLinkPanel],
    ['save', t('exportBackup'), exportBackup],
    ['load', t('importBackup'), () => $('backupFile').click()],
    !isInstalled && ['install', t('install'), installPanel],
  ]);
  keepHeaderWorking('home-menu', homeMenu);
  const menu = $('panel').querySelector('.menu');
  try {
    // the oldest one is running; a newer one is still waiting for "Update"
    const [cache] = (await caches.keys()).filter(key => key.startsWith(CACHE_PREFIX)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    if (cache && menu.isConnected) $('panel').append(el('p', { className: 'version', textContent: t('version', cache.slice(CACHE_PREFIX.length)) }));
  } catch {}
}
/* Moves on to the next language in STRINGS */
$('languageButton').onclick = () => {
  const codes = Object.keys(STRINGS);
  setLanguage(codes[(codes.indexOf(language) + 1) % codes.length]); render();
  if (!redrawPanel) return;
  const panel = $('panel'), position = panel.scrollTop / panel.scrollHeight; // stay on the same help step
  redrawPanel(); panel.scrollTop = position * panel.scrollHeight; $('languageButton').focus({ preventScroll: true });
};
let installPrompt = null;
addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; });
function installPanel() {
  if (installPrompt) { closePanel(); installPrompt.prompt(); installPrompt = null; return; }
  openPanel(t('installTitle'), paragraph(t(isApple ? 'installIphone' : 'installAndroid')), closeButton());
}

/* ---------- Help, with pictures of the app in each language: help/<language>/<picture>.webp ---------- */
const HELP_PICTURES = ['1-create', '2-add', '3-tick', '4-price', '5-total', '6-edit', '7-new-trip', '8-menu'];
/* Height of each 720 px wide picture, so the text does not jump while they load */
const HELP_HEIGHTS = { pt: [800, 500, 1206, 702, 446, 532, 460, 1266], en: [800, 500, 1206, 702, 446, 532, 460, 1266] };
function helpPanel() {
  openPanel(t('helpTitle'), el('ol', { className: 'help' }, ...t('helpSteps').map((step, i) =>
    el('li', {}, el('h4', {}, el('b', { textContent: i + 1 }), step.title), paragraph(step.text),
      el('img', { src: `help/${language}/${HELP_PICTURES[i]}.webp`, alt: step.alt, width: 720, height: HELP_HEIGHTS[language]?.[i] ?? 720 })))),
    el('div', { className: 'panel-actions' }, button('primary', t('close'), closePanel)));
  keepHeaderWorking('help', helpPanel);
}
document.querySelectorAll('[data-help]').forEach(e => e.onclick = () => panelKind === 'help' ? closePanel() : helpPanel());

/* ---------- Start ---------- */
addEventListener('storage', event => { // changed in another tab
  if (event.key !== STORAGE_KEY || isPanelOpen()) return;
  const openId = state.cur; state = load(); state.cur = state.lists.some(list => list.id === openId) ? openId : null; render();
});
const urlWithoutHash = () => location.pathname + location.search;
function receiveLink(hash) {
  hidePanel(); state.cur = null; history.replaceState({ depth: 0 }, '', urlWithoutHash()); render(); offerList(readLink(hash), true);
}
translatePage();
if (!currentList()) state.cur = null;
if (location.hash.startsWith(LINK_PREFIX)) receiveLink(location.hash);
else {
  history.replaceState({ depth: 0 }, '', urlWithoutHash());
  if (state.cur) history.pushState({ depth: 1 }, '');
  render();
}
addEventListener('hashchange', () => { if (location.hash.startsWith(LINK_PREFIX)) receiveLink(location.hash); });
document.fonts?.ready.then(layout);
navigator.storage?.persist?.().catch(() => {});

/* New version: tell the person and only reload when they accept */
if ('serviceWorker' in navigator) {
  const hadVersion = !!navigator.serviceWorker.controller; let accepted = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(registration => {
    const tell = () => {
      if (registration.waiting && hadVersion) toast(t('newVersion'), t('update'), () => { accepted = true; registration.waiting?.postMessage('skip-waiting'); }, 15000);
    };
    tell(); registration.addEventListener('updatefound', () => registration.installing?.addEventListener('statechange', tell));
    addEventListener('visibilitychange', () => { if (!document.hidden) registration.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (accepted) location.reload(); });
}
