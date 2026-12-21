'use strict';
/* ---------- Números: dinheiro em cêntimos inteiros, peso em gramas inteiras ---------- */
const $ = id => document.getElementById(id);
const euro = c => { const s = String(Math.abs(c)).padStart(3, '0'); return `${s.slice(0, -2)},${s.slice(-2)}\u00a0€`; };
const euroShort = c => c % 100 ? euro(c) : `${c / 100}\u00a0€`;
const plain = c => euro(c).slice(0, -2);
/* Lê "1,99", "1.99" ou "2" com até `dec` casas, sem passar por vírgula flutuante */
function toInt(txt, dec) {
  const m = String(txt).replace(/[€\s\u00a0]/g, '').replace(',', '.').match(/^(\d{0,6})(?:\.(\d*))?$/);
  if (!m || (!m[1] && !m[2])) return null;
  const f = m[2] || '';
  if (f.length > dec && /[1-9]/.test(f.slice(dec))) return null;
  return Number((m[1] || '0') + f.slice(0, dec).padEnd(dec, '0'));
}
const kg = g => { const [a, b] = (g / 1000).toFixed(3).split('.'); return a + (+b ? ',' + b : ''); };
const qty = x => x.u === 'kg' ? kg(x.q) : String(x.q);
/* Cada linha é arredondada ao cêntimo */
const lineTotal = x => x.p == null ? 0 : x.u === 'kg' ? Math.round(x.p * x.q / 1000) : x.p * x.q;
const totals = l => l.items.reduce((s, x) => { const v = lineTotal(x); s.all += v; if (x.c) { s.cart += v; s.n++; } if (x.p == null) s.no++; return s; }, { cart: 0, all: 0, n: 0, no: 0 });
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const keyOf = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() || n;

/* ---------- Dados: tudo em localStorage, gravado a cada alteração ---------- */
const KEY = 'compras-dados-v1';
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const okInt = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
/* Valida tudo o que vem de fora (link, ficheiro ou armazenamento) */
function cleanItem(x) {
  if (!isObj(x) || typeof x.n !== 'string' || !x.n.trim()) return null;
  const u = x.u === 'kg' ? 'kg' : 'un', p = okInt(x.p, 99999999) ? x.p : null;
  return { id: uid(), n: x.n.trim().slice(0, 120), q: okInt(x.q, 9999999) && x.q > 0 ? x.q : u === 'kg' ? 1000 : 1, u, p, c: !!x.c && p != null, ct: okInt(x.ct, 1e15) ? x.ct : 0 };
}
function cleanList(l) {
  if (!isObj(l) || !Array.isArray(l.items)) return null;
  return { id: uid(), n: (typeof l.n === 'string' && l.n.trim() || 'Lista').slice(0, 80), goal: okInt(l.goal, 99999999) && l.goal > 0 ? l.goal : 10000, items: l.items.slice(0, 1000).map(cleanItem).filter(Boolean) };
}
function cleanMem(m) {
  const o = Object.create(null);
  if (isObj(m)) for (const v of Object.values(m)) { const x = cleanItem(v); if (x) o[keyOf(x.n)] = { n: x.n, u: x.u, p: x.p }; }
  return o;
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch {}
  if (raw) try {
    const d = JSON.parse(raw);
    if (Array.isArray(d.lists)) return { lists: d.lists.map(l => { const c = cleanList(l); if (c && typeof l.id === 'string') c.id = l.id; return c; }).filter(Boolean), mem: cleanMem(d.mem), cur: d.cur || null };
  } catch { try { localStorage.setItem(KEY + '-danificado', raw); } catch {} }
  return { lists: [], mem: cleanMem(), cur: null };
}
let S = load(), saveBad = false;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ v: 1, lists: S.lists, mem: S.mem, cur: S.cur })); saveBad = false; } catch { saveBad = true; }
}
const cur = () => S.lists.find(l => l.id === S.cur);
const remember = x => { S.mem[keyOf(x.n)] = { n: x.n, u: x.u, p: x.p ?? S.mem[keyOf(x.n)]?.p ?? null }; };
const commit = () => { save(); render(); };

/* ---------- Desenho. Os nomes entram sempre como texto (textContent) ---------- */
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k === 'on' ? e.addEventListener('click', v) : k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v);
  e.append(...kids.filter(k => k != null)); return e;
}
function svg(d) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'st'); p.setAttribute('d', d); s.append(p); return s; }
const TICK = 'M4 13l5 5L20 6', PEN = 'M4 20l1-5L16 4l4 4L9 19z', DOTS = 'M12 5h.01M12 12h.01M12 19h.01';

function rowOf(x) {
  const info = x.p == null
    ? h('span', { className: 'mt' }, qty(x) + (x.u === 'kg' ? ' kg · ' : ' un. · '), h('em', { textContent: 'sem preço' }))
    : h('span', { className: 'mt' }, h('b', { className: 'num', textContent: euro(lineTotal(x)) }), ` ${qty(x)}${x.u === 'kg' ? ' kg' : ''} × ${euro(x.p)}`);
  return h('li', { className: x.c ? 'in' : '', id: 'i-' + x.id },
    h('button', { className: 'mark', id: 'm-' + x.id, 'aria-pressed': x.c, on: () => toggle(x.id) }, h('span', { className: 'ck' }, svg(TICK)), h('span', {}, h('span', { className: 'nm', textContent: x.n }), info)),
    h('button', { className: 'edit', id: 'e-' + x.id, 'aria-label': 'Editar ' + x.n, on: () => itemPanel(x.id) }, svg(PEN)));
}
let hitBefore = null;
function render() {
  const l = cur(), focus = document.activeElement?.id;
  $('home').hidden = !!l; $('shop').hidden = !l;
  document.querySelectorAll('[data-warn]').forEach(w => { w.hidden = !saveBad; w.textContent = 'Este telemóvel não está a deixar guardar a lista. Se fechares a app, perdes as alterações. Não uses o modo privado.'; });
  if (!l) {
    hitBefore = null;
    $('noLists').hidden = !!S.lists.length;
    $('lists').replaceChildren(...S.lists.map(x => { const t = totals(x); return h('li', {}, h('button', { className: 'lk', on: () => openList(x.id) }, h('strong', { textContent: x.n }), h('span', { textContent: `${plural(x.items.length, 'produto', 'produtos')} · ${euro(t.cart)} de ${euroShort(x.goal)}` })), h('button', { className: 'ico', 'aria-label': 'Opções de ' + x.n, on: () => listMenu(x.id) }, svg(DOTS))); }));
  } else {
    const t = totals(l), hit = t.cart >= l.goal;
    $('lname').textContent = l.n;
    $('total').textContent = euro(t.cart);
    $('left').textContent = hit ? 'Objetivo atingido!' : `Faltam ${euro(l.goal - t.cart)} para ${euroShort(l.goal)}`;
    $('head').classList.toggle('hit', hit);
    document.querySelector('#prog i').style.width = Math.min(100, t.cart / l.goal * 100) + '%';
    $('est').textContent = l.items.length ? `Lista completa: ${euro(t.all)}${t.no ? ` (${plural(t.no, 'produto', 'produtos')} sem preço)` : ''}` : `Objetivo: ${euroShort(l.goal)}`;
    if (hitBefore !== null) $('live').textContent = `Total ${euro(t.cart)}. ${$('left').textContent}`;
    hitBefore = hit;
    const a = l.items.filter(x => !x.c), b = l.items.filter(x => x.c).sort((x, y) => y.ct - x.ct);
    $('l0').replaceChildren(...a.map(rowOf)); $('l1').replaceChildren(...b.map(rowOf));
    $('s0').hidden = !a.length; $('s1').hidden = !b.length; $('noItems').hidden = !!l.items.length;
    $('h0').textContent = `Falta apanhar (${a.length})`; $('h1').textContent = `No carrinho (${b.length})`;
  }
  if (/^[me]-/.test(focus || '')) $(focus)?.focus({ preventScroll: true });
  layout();
}

/* ---------- Altura: a app ocupa só o espaço que o teclado deixa livre ---------- */
function layout() {
  const v = window.visualViewport, H = v ? v.height : innerHeight;
  if (v && v.scale > 1.05) return; // a pessoa ampliou com os dedos
  const a = $('app'); a.style.setProperty('--h', H + 'px'); a.style.top = (v ? v.offsetTop : 0) + 'px';
  a.classList.toggle('kb', H < 480 && !!document.activeElement?.matches('input'));
  const s = cur() ? $('shop') : $('home');
  a.style.setProperty('--top', s.querySelector('header').offsetHeight + 'px');
  a.style.setProperty('--foot', s.querySelector('footer').offsetHeight + 'px');
}
window.visualViewport?.addEventListener('resize', layout); window.visualViewport?.addEventListener('scroll', layout);
addEventListener('resize', layout); addEventListener('focusin', layout); addEventListener('focusout', () => setTimeout(layout));

/* ---------- Avisos com "Anular" ---------- */
let toastT;
function toast(text, label, fn, ms = 7000) {
  const t = $('toast'), [s, b] = t.children;
  s.textContent = text; b.textContent = label || ''; b.hidden = !label; b.onclick = () => { t.hidden = true; fn(); };
  t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms);
}

/* ---------- Navegação: o botão "voltar" do telemóvel fecha o painel ou volta às listas ---------- */
let onClose = null, returnTo = null;
const panelOpen = () => !$('veil').hidden;
function hidePanel() {
  if (!panelOpen()) return;
  const f = onClose; onClose = null; $('veil').hidden = true; $('home').inert = $('shop').inert = false; f?.();
  if (returnTo) $(returnTo)?.focus({ preventScroll: true });
}
function closePanel() { if (panelOpen()) { hidePanel(); history.back(); } }
function panel(title, ...kids) {
  if (panelOpen()) { const f = onClose; onClose = null; f?.(); }
  else { returnTo = document.activeElement?.id; history.pushState({ d: 2 }, ''); }
  $('toast').hidden = true;
  $('panel').className = ''; $('panel').replaceChildren(h('h3', { id: 'ptitle', textContent: title }), ...kids);
  $('panel').scrollTop = 0; $('veil').hidden = false; $('home').inert = $('shop').inert = true; layout();
}
function openList(id) {
  if (panelOpen()) { hidePanel(); history.replaceState({ d: 1 }, ''); } else history.pushState({ d: 1 }, '');
  S.cur = id; $('add').value = ''; typing(); save(); render(); $('body').scrollTop = 0;
}
addEventListener('popstate', e => {
  const d = e.state?.d ?? 0;
  if (d < 2) hidePanel();
  if (d < 1 && S.cur) { S.cur = null; $('toast').hidden = true; commit(); }
});
$('back').onclick = () => history.back();
$('veil').addEventListener('click', e => { if (e.target === $('veil')) closePanel(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); });
const btn = (cls, text, on) => h('button', { type: 'button', className: cls, textContent: text, on });
const cancel = (t = 'Cancelar') => btn('alt', t, closePanel);
function confirmPanel(title, text, yes, fn, danger) {
  panel(title, h('p', { textContent: text }), btn(danger ? 'yel' : 'go', yes, fn), h('div', { className: 'stack' }, cancel()));
}
function menu(title, entries) {
  panel(title, h('div', { className: 'menu' }, ...entries.filter(Boolean).map(([t, f, c]) => btn(c || '', t, f))), h('div', { className: 'stack' }, cancel('Fechar')));
}

/* ---------- Listas ---------- */
const freeName = n => { const has = new Set(S.lists.map(l => l.n)); if (!has.has(n)) return n; let i = 2; while (has.has(`${n} (${i})`)) i++; return `${n} (${i})`; };
function goalInput(start) {
  const other = h('input', { id: 'gOther', inputMode: 'decimal', autocomplete: 'off', placeholder: 'Ex.: 80', value: start && start !== 10000 && start !== 12000 ? plain(start) : '' });
  let v = start;
  const b = [10000, 12000].map(g => btn('', euroShort(g), () => { v = g; other.value = ''; mark(); }));
  const mark = () => b.forEach((x, i) => x.setAttribute('aria-pressed', !other.value.trim() && v === [10000, 12000][i]));
  other.oninput = mark; mark();
  return { el: h('div', {}, h('label', {}, 'Valor objetivo'), h('div', { className: 'seg' }, ...b), h('label', { style: 'margin-top:10px' }, 'Outro valor (€)', other)), get: () => other.value.trim() ? toInt(other.value, 2) || null : v };
}
function form(title, body, text, submit) {
  const err = h('p', { className: 'err', role: 'alert', hidden: true });
  const f = h('form', { noValidate: true }, ...body, err, h('div', { className: 'foot' }, h('button', { className: 'go', textContent: text })), h('div', { className: 'stack' }, cancel()));
  f.onsubmit = e => { e.preventDefault(); const m = submit(); if (m) { err.textContent = m; err.hidden = false; } };
  panel(title, f);
}
const BADGOAL = 'Escreve o valor em euros, por exemplo 80 ou 80,50.';
function newList() {
  const d = new Date().toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' });
  const n = h('input', { id: 'nName', value: freeName('Compras de ' + d), maxLength: 80, autocomplete: 'off' }), g = goalInput(10000);
  form('Nova lista', [h('label', { style: 'margin-bottom:12px' }, 'Nome', n), g.el], 'Criar lista', () => {
    const goal = g.get(); if (!goal) return BADGOAL;
    const l = { id: uid(), n: n.value.trim() || 'Compras', goal, items: [] }; S.lists.unshift(l); openList(l.id);
  });
}
function goalPanel(l) {
  const g = goalInput(l.goal);
  form('Valor objetivo', [g.el], 'Guardar', () => { const v = g.get(); if (!v) return BADGOAL; l.goal = v; commit(); closePanel(); });
}
function renamePanel(l) {
  const n = h('input', { id: 'rName', value: l.n, maxLength: 80, autocomplete: 'off' });
  form('Mudar o nome', [h('label', { style: 'margin-bottom:12px' }, 'Nome da lista', n)], 'Guardar', () => { if (!n.value.trim()) return 'Escreve um nome.'; l.n = n.value.trim(); commit(); closePanel(); });
  n.focus(); n.select();
}
function again(l) {
  const was = l.items.filter(x => x.c).map(x => x.id);
  l.items.forEach(x => x.c = false); commit(); if (panelOpen()) closePanel();
  toast('Tudo desmarcado. Produtos e preços mantidos.', 'Anular', () => { l.items.forEach(x => { if (was.includes(x.id) && x.p != null) x.c = true; }); commit(); });
}
function listMenu(id) {
  const l = S.lists.find(x => x.id === id);
  menu(l.n, [
    l.items.some(x => x.c) && ['Nova compra (desmarcar tudo)', () => again(l)],
    ['Partilhar por link', () => share(l)],
    ['Mudar o valor objetivo', () => goalPanel(l)],
    ['Mudar o nome', () => renamePanel(l)],
    ['Duplicar', () => { const c = cleanList(l); c.n = freeName((l.n + ' (cópia)').slice(0, 76)); c.items.forEach(x => x.c = false); S.lists.splice(S.lists.indexOf(l) + 1, 0, c); commit(); closePanel(); toast(`Criada “${c.n}”`, 'Abrir', () => { if (S.cur) { S.cur = c.id; $('body').scrollTop = 0; commit(); } else openList(c.id); }); }],
    ['Apagar lista', () => confirmPanel(`Apagar “${l.n}”?`, `Tem ${plural(l.items.length, 'produto', 'produtos')}. Não dá para recuperar.`, 'Apagar', () => {
      S.lists = S.lists.filter(x => x !== l); const inside = S.cur === l.id; S.cur = null; commit(); hidePanel(); history.go(inside ? -2 : -1);
    }, true), 'del'],
  ]);
}
$('newList').onclick = newList;
$('listMenu').onclick = () => listMenu(S.cur);
$('money').onclick = () => goalPanel(cur());
$('again').onclick = () => again(cur());

/* ---------- Produtos ---------- */
const find = id => cur()?.items.find(x => x.id === id);
function toggle(id) {
  const x = find(id); if (!x) return;
  if (!x.c && x.p == null) return pricePanel(x, () => putIn(x));
  if (x.c) { x.c = false; commit(); } else putIn(x);
}
function putIn(x) { x.c = true; x.ct = Date.now(); remember(x); commit(); }
function flash(id) { const e = $('i-' + id); if (e) { e.scrollIntoView({ block: 'center' }); e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 1600); } }

/* Campos de quantidade, peso e preço; `changed` recebe só valores válidos (preço pode ser null) */
function fields(x, changed) {
  let u = x.u;
  const q = h('input', { id: 'fQty', inputMode: 'decimal', autocomplete: 'off', value: qty(x) });
  const p = h('input', { id: 'fPrice', inputMode: 'decimal', autocomplete: 'off', enterKeyHint: 'done', placeholder: '0,00', value: x.p == null ? '' : plain(x.p) });
  const ql = h('label', { htmlFor: 'fQty' }), pl = h('label', { htmlFor: 'fPrice' }), out = h('b', { className: 'num' });
  const seg = [['un', 'À unidade'], ['kg', 'A peso (kg)']].map(([v, t]) => btn('', t, () => { if (u === v) return; u = v; q.value = '1'; upd(); }));
  const read = () => ({ u, q: toInt(q.value, u === 'kg' ? 3 : 0), p: p.value.trim() ? toInt(p.value, 2) : null });
  const why = must => { const r = read(); if (!r.q) { q.focus(); return u === 'kg' ? 'Escreve o peso em kg, por exemplo 0,750.' : 'Escreve uma quantidade inteira, por exemplo 2.'; } if (p.value.trim() && r.p == null) { p.focus(); return 'Escreve o preço assim: 1,99.'; } if (must && r.p == null) { p.focus(); return 'Falta o preço, por exemplo 1,99.'; } return ''; };
  const upd = () => {
    seg.forEach((b, i) => b.setAttribute('aria-pressed', u === ['un', 'kg'][i]));
    ql.textContent = u === 'kg' ? 'Peso (kg)' : 'Quantidade'; pl.textContent = u === 'kg' ? 'Preço por kg (€)' : 'Preço de cada (€)';
    const r = read(); out.textContent = r.q && r.p != null ? euro(lineTotal(r)) : '—';
    if (r.q && (r.p != null || !p.value.trim())) changed?.(r);
  };
  const step = s => () => { const d = u === 'kg' ? 100 : 1, v = toInt(q.value, u === 'kg' ? 3 : 0) || 0; q.value = qty({ u, q: Math.min(999999, Math.max(d, v + s * d)) }); upd(); };
  q.oninput = p.oninput = upd; q.onfocus = () => q.select();
  const minus = btn('', '−', step(-1)), plus = btn('', '+', step(1)); minus.setAttribute('aria-label', 'Menos'); plus.setAttribute('aria-label', 'Mais');
  upd();
  return { read, why, p, el: [h('div', { className: 'seg', role: 'group', 'aria-label': 'Vendido' }, ...seg), h('div', { className: 'two' }, h('div', {}, ql, h('div', { className: 'step' }, minus, q, plus)), h('div', {}, pl, p)), h('div', { className: 'line' }, h('span', { textContent: 'Fica em' }), out)] };
}
/* Falta o preço: pede-o e só depois marca */
function pricePanel(x, done) {
  const f = fields(x);
  form(x.n, f.el, 'Pôr no carrinho', () => { const m = f.why(true); if (m) return m; Object.assign(x, f.read()); done(); closePanel(); });
  f.p.focus();
}
/* Editar: cada alteração fica logo guardada e o total muda na hora */
function itemPanel(id) {
  const x = find(id); if (!x) return;
  const f = fields(x, r => { if (r.u !== x.u || r.q !== x.q || r.p !== x.p) { Object.assign(x, r); commit(); } });
  const n = h('input', { id: 'fName', value: x.n, maxLength: 120, autocomplete: 'off' });
  n.oninput = () => { if (n.value.trim()) { x.n = n.value.trim(); $('ptitle').textContent = x.n; commit(); } };
  const err = h('p', { className: 'err', role: 'alert', hidden: true });
  const fm = h('form', { noValidate: true }, ...f.el, err, h('label', {}, 'Nome', n), h('div', { className: 'foot' }, h('button', { className: 'go', textContent: 'Feito' })),
    btn('alt del', 'Apagar produto', () => {
      const l = cur(), i = l.items.indexOf(x); onClose = null; l.items.splice(i, 1); commit(); closePanel();
      toast(`“${x.n}” apagado`, 'Anular', () => { l.items.splice(i, 0, x); commit(); flash(x.id); });
    }));
  fm.lastChild.style.marginTop = '8px';
  fm.onsubmit = e => { e.preventDefault(); const m = f.why(); if (m) { err.textContent = m; err.hidden = false; } else closePanel(); };
  panel(x.n, fm);
  onClose = () => { remember(x); if (x.c && x.p == null) { x.c = false; toast(`“${x.n}” saiu do carrinho: falta o preço`); } commit(); };
}

/* Juntar depressa: "leite", "6 leite", "leite x6", "1,5 kg laranjas", "500 g fiambre" */
function parse(s) {
  s = s.replace(/\s+/g, ' ').trim(); let q = null, u = null, m;
  if ((m = s.match(/^(\d+(?:[.,]\d+)?) ?(kg|g) (?:de )?(.+)$/i)) && (q = toInt(m[1], m[2].toLowerCase() === 'g' ? 0 : 3))) { u = 'kg'; s = m[3]; }
  else if ((m = s.match(/^([1-9]\d{0,2}) ?x? (.+)$/i)) && !/^(l|lt|ml|cl|kg|g)\b/i.test(m[2])) { q = +m[1]; s = m[2]; }
  else if (m = s.match(/^(.+?) x ?([1-9]\d{0,2})$/i)) { q = +m[2]; s = m[1]; }
  return s ? { n: (s[0].toUpperCase() + s.slice(1)).slice(0, 120), q, u } : null;
}
function addItem(text, inCart, name) {
  const r = parse(text); if (!r) return $('add').focus();
  if (name) r.n = name;
  const l = cur(), k = keyOf(r.n), dup = l.items.find(x => keyOf(x.n) === k);
  const finish = keep => { $('add').value = ''; typing(); if (!keep) $('add').blur(); };
  if (dup) {
    finish(inCart); if (inCart && !dup.c) { toggle(dup.id); if (dup.c) toast(`“${dup.n}” estava na lista e foi para o carrinho`); return; }
    toast(`“${dup.n}” já está ${dup.c ? 'no carrinho' : 'na lista'}`, 'Mudar', () => itemPanel(dup.id)); return flash(dup.id);
  }
  const m = S.mem[k], u = r.u || (r.q ? 'un' : m?.u) || 'un';
  const x = { id: uid(), n: r.n, q: r.q || (u === 'kg' ? 1000 : 1), u, p: m && m.u === u ? m.p : null, c: false, ct: 0 };
  const push = () => { l.items.push(x); remember(x); };
  if (!inCart) { push(); finish(true); commit(); $('add').focus(); return $('i-' + x.id)?.scrollIntoView({ block: 'nearest' }); }
  finish();
  if (x.p == null || u === 'kg') pricePanel(x, () => { push(); putIn(x); }); else { push(); putIn(x); toast(`“${x.n}” no carrinho`); }
}
function typing() {
  const v = $('add').value, r = v.trim() ? parse(v) : null, box = $('sug'); let o = [];
  if (r) { const k = keyOf(r.n), have = new Set(cur()?.items.map(x => keyOf(x.n))); o = Object.entries(S.mem).filter(([a]) => !have.has(a) && (a.startsWith(k) || a.includes(' ' + k))).slice(0, 6); }
  box.replaceChildren(...o.map(([, m]) => { const b = btn('', m.n + (m.p != null ? ` · ${euro(m.p)}${m.u === 'kg' ? '/kg' : ''}` : ''), () => { const q = r.u ? kg(r.q) + ' kg ' : r.q ? r.q + ' ' : ''; addItem(q + m.n, false, m.n); }); b.onmousedown = e => e.preventDefault(); return b; }));
  box.classList.toggle('on', !!o.length); $('addf').classList.toggle('typing', !!v.trim()); layout();
}
$('add').oninput = typing;
$('addf').onsubmit = e => { e.preventDefault(); addItem($('add').value, false); };
$('addc').onclick = () => addItem($('add').value, true);
$('addb').onmousedown = e => e.preventDefault(); // não fechar o teclado antes do toque contar

/* ---------- Partilha por link: os dados vão só no fragmento #, nunca para um servidor ---------- */
const b64 = s => btoa(Array.from(new TextEncoder().encode(s), c => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
const linkOf = l => location.href.split('#')[0] + '#lista=' + b64(JSON.stringify([1, l.n, l.goal, l.items.map(x => [x.n, x.q, x.u === 'kg' ? 1 : 0, x.p])]));
function readLink(t) {
  try {
    const m = String(t).match(/#lista=([\w-]+)/), d = JSON.parse(unb64(m[1]));
    if (d[0] !== 1 || !Array.isArray(d[3])) return null;
    return cleanList({ n: d[1], goal: d[2], items: d[3].map(a => Array.isArray(a) ? { n: a[0], q: a[1], u: a[2] ? 'kg' : 'un', p: a[3] } : null) });
  } catch { return null; }
}
function share(l) {
  const url = linkOf(l), copy = async () => { try { await navigator.clipboard.writeText(url); closePanel(); toast('Link copiado'); } catch { box.focus(); box.select(); } };
  const box = h('input', { id: 'sLink', readOnly: true, value: url });
  panel('Partilhar lista', h('p', { textContent: 'Quem abrir o link recebe uma cópia desta lista, com quantidades e preços. O que mudares depois não passa para a outra pessoa.' }),
    navigator.share ? btn('go', 'Enviar (WhatsApp, mensagem…)', () => navigator.share({ title: l.n, text: `Lista de compras: ${l.n}`, url }).then(closePanel, () => {})) : null,
    h('div', { className: 'stack' }, btn(navigator.share ? 'alt' : 'go', 'Copiar link', copy)), h('label', { style: 'margin-top:12px' }, 'Link', box), h('div', { className: 'stack' }, cancel('Fechar')));
}
const isApple = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function offer(l, fromLink) {
  if (!l) return panel('Link inválido', h('p', { textContent: 'O link está incompleto ou estragado. Pede para o enviarem outra vez.' }), cancel('Fechar'));
  l.items.forEach(x => x.c = false);
  panel('Guardar esta lista?', h('p', { textContent: `“${l.n}”, com ${plural(l.items.length, 'produto', 'produtos')} e objetivo de ${euroShort(l.goal)}. As tuas listas ficam como estão.` }),
    fromLink && isApple && !installed ? h('p', { textContent: 'Tens a app no ecrã principal do iPhone? Então copia o link da mensagem, abre a app e usa “Abrir link de lista” no menu ⋮.' }) : null,
    btn('go', 'Guardar lista', () => { l.n = freeName(l.n); S.lists.unshift(l); l.items.forEach(x => { if (!S.mem[keyOf(x.n)]) remember(x); }); openList(l.id); }), h('div', { className: 'stack' }, cancel('Agora não')));
}
function pastePanel() {
  const i = h('input', { id: 'pLink', autocomplete: 'off', placeholder: 'Colar aqui o link' });
  form('Abrir link de lista', [h('p', { textContent: 'Copia o link que recebeste por mensagem e cola-o aqui.' }), i], 'Abrir', () => { const l = readLink(i.value); if (!l) return 'Esse link não tem uma lista. Copia-o inteiro.'; offer(l); });
  i.style.marginBottom = '10px'; i.focus();
}

/* ---------- Cópia de segurança ---------- */
async function exportAll() {
  const d = new Date(), name = `compras-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  const blob = new Blob([JSON.stringify({ app: 'compras', v: 1, lists: S.lists, mem: S.mem }, null, 1)], { type: 'application/json' });
  if (isApple) try { const f = new File([blob], name, { type: blob.type }); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return closePanel(); } } catch (e) { if (e.name === 'AbortError') return; }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  closePanel(); toast('Cópia guardada nas transferências');
}
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let d; try { d = JSON.parse(await f.text()); } catch {}
  const L = d?.app === 'compras' && Array.isArray(d.lists) ? d.lists.map(cleanList).filter(Boolean) : null;
  if (!L) return panel('Ficheiro inválido', h('p', { textContent: 'Este ficheiro não é uma cópia de segurança desta app.' }), cancel('Fechar'));
  confirmPanel('Importar cópia?', `Vão ser juntas ${plural(L.length, 'lista', 'listas')}. As que já tens ficam como estão.`, 'Importar', () => {
    L.forEach(l => { l.n = freeName(l.n); S.lists.push(l); }); S.mem = Object.assign(cleanMem(d.mem), S.mem); commit(); closePanel(); toast(`${plural(L.length, 'lista importada', 'listas importadas')}`);
  });
};
$('homeMenu').onclick = async () => {
  menu('Opções', [
    ['Abrir link de lista', pastePanel],
    ['Guardar cópia de segurança (JSON)', exportAll],
    ['Importar cópia de segurança', () => $('file').click()],
    !installed && ['Pôr a app no ecrã principal', installPanel],
  ]);
  try { const c = (await caches.keys()).filter(k => k.startsWith('compras-')).sort().pop(); if (c && $('panel').querySelector('.menu')) $('panel').append(h('p', { className: 'ver', textContent: 'Versão ' + c.slice(8) + ' · pronta a usar sem rede' })); } catch {}
};
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
function installPanel() {
  if (installEvt) { closePanel(); installEvt.prompt(); installEvt = null; return; }
  panel('Pôr no ecrã principal', h('p', { textContent: isApple ? 'No Safari, toca em Partilhar (o quadrado com a seta) e escolhe “Adicionar ao ecrã principal”.' : 'No Chrome, toca no menu ⋮ e escolhe “Adicionar ao ecrã principal” ou “Instalar app”.' }), cancel('Fechar'));
}

/* ---------- Ajuda, com imagens da própria app (pasta ajuda/) ---------- */
const HELP = [
  ['1-criar', 'Criar a lista', 'Toca em “Nova lista”. Escolhe quanto queres gastar para ganhar os vales: 100 €, 120 € ou outro valor.', 'Painel para criar uma lista, com os botões 100 € e 120 €'],
  ['2-juntar', 'Juntar os produtos', 'Escreve em baixo e toca em “Juntar à lista”. Se quiseres mais do que um, põe o número antes: “6 leite”. O preço pode ficar para a loja.', 'Produto escrito em baixo e botão Juntar à lista'],
  ['3-marcar', 'Na loja, tocar no produto', 'Quando puseres um produto no carrinho, toca nele. Fica riscado e o preço soma sozinho. Enganaste-te? Toca outra vez.', 'Lista com o círculo de um produto destacado'],
  ['4-preco', 'Escrever o preço', 'Se o produto ainda não tiver preço, a app pergunta. Escreve o que está na prateleira e toca em “Pôr no carrinho”. Para fruta ou carne, escolhe “A peso (kg)”.', 'Painel a pedir o preço de um produto'],
  ['5-total', 'Ver quanto falta', 'O número grande é o que já está no carrinho. Por baixo vês quanto falta. Quando chegares lá, esta zona fica verde.', 'Total no carrinho e valor que falta, no topo do ecrã'],
  ['6-editar', 'Mudar ou apagar', 'Toca no lápis para mudar a quantidade, o preço ou o nome, ou para apagar o produto.', 'Lápis ao lado de um produto, destacado'],
  ['7-nova', 'Na próxima vez', 'Toca em “Nova compra”, no fundo da lista. Fica tudo por apanhar outra vez e os preços ficam guardados.', 'Botão Nova compra no fundo da lista'],
  ['8-menu', 'Mais opções', 'Nos três pontinhos podes enviar a lista por WhatsApp, mudar o valor, fazer uma cópia ou apagar a lista.', 'Menu da lista aberto'],
];
/* altura de cada imagem (720 px de largura), para o texto não saltar enquanto carregam */ const HELP_H = {'1-criar': 754, '2-juntar': 258, '3-marcar': 1140, '5-total': 410, '4-preco': 596, '6-editar': 500, '7-nova': 478, '8-menu': 1162};
function helpPanel() {
  panel('Como usar a app', h('ol', { className: 'help' }, ...HELP.map(([f, t, d, alt], i) =>
    h('li', {}, h('h4', {}, h('b', { textContent: i + 1 }), t), h('p', { textContent: d }), h('img', { src: `ajuda/${f}.webp`, alt, width: 720, height: HELP_H[f] })))),
    h('div', { className: 'foot' }, btn('go', 'Fechar', closePanel)));
}
document.querySelectorAll('[data-help]').forEach(b => b.onclick = helpPanel);

/* ---------- Arranque ---------- */
addEventListener('storage', e => { if (e.key === KEY && !panelOpen()) { const c = S.cur; S = load(); S.cur = S.lists.some(l => l.id === c) ? c : null; render(); } });
if (!cur()) S.cur = null;
let incoming = location.hash.startsWith('#lista=') ? location.hash : null;
const clean = () => location.pathname + location.search;
history.replaceState({ d: 0 }, '', clean());
if (S.cur) history.pushState({ d: 1 }, '');
render();
if (incoming) { if (S.cur) { S.cur = null; history.replaceState({ d: 0 }, ''); render(); } offer(readLink(incoming), true); }
addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#lista=')) return;
  const l = readLink(location.hash); hidePanel(); S.cur = null; history.replaceState({ d: 0 }, '', clean()); render(); offer(l, true);
});
document.fonts?.ready.then(layout);
navigator.storage?.persist?.().catch(() => {});

/* Versão nova: avisa e só recarrega quando a pessoa aceita */
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller; let asked = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const tell = () => { if (reg.waiting && had) toast('Há uma versão nova da app', 'Atualizar', () => { asked = true; reg.waiting?.postMessage('atualizar'); }, 15000); };
    tell(); reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', tell));
    addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked) location.reload(); });
}
