{
const C = Core, $ = id => document.getElementById(id), main = $('main'), dlg = $('dlg'), input = $('input');
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const k in props) k in n && k !== 'list' ? (n[k] = props[k]) : n.setAttribute(k, props[k]);
  n.append(...kids.flat().filter(k => k != null && k !== false)); return n;
};
const ui = { screen: 'week', hide: false, open: {}, asking: {}, find: '', edit: null };
let today = C.iso(new Date()), model = new Map();
const store = new Store(() => { if (!ui.quick || document.activeElement !== ui.quick.input) render(); });
try { ui.hide = localStorage.getItem('tasks.hide') === '1'; } catch {}

const all = () => [...store.items.values()];
const isWork = it => it.area === 'Work';
const shown = it => !(ui.hide && isWork(it));
const live = it => it.state === 'open' && shown(it);
const inWeek = it => live(it) && C.visible(it, today);
const byOrder = (a, b) => (a.order ?? a.created) - (b.order ?? b.created);
// Every task starts with the emoji of its category. A work project has a sign of its own, which stands for Work too.
const EMOJI = { Work: '💼', Home: '🏠', Errands: '🛒', Money: '💰', Health: '🩺', Music: '🎵', 'Video & posts': '🎬', Fun: '🎉', Other: '📌' };
// An emoji you chose yourself is kept with the category, in its item with the state “area”.
let signs = new Map();
const readSigns = () => { signs = new Map(all().filter(x => x.state === 'area' && x.emoji).map(x => [x.area, x.emoji])); };
const emo = it => (it.tag && C.TAGS[it.tag]) || signs.get(it.area || 'Other') || EMOJI[it.area || 'Other'] || '🏷️';
const label = it => emo(it) + ' ' + it.name;
const named = (it, sub) => [el('span', { className: 'emo', ariaHidden: 'true' }, emo(it)), el('span', {}, it.name, sub && el('small', {}, sub))];
// How long a task takes stands at the end of its row, and is changed in the opened task. A meeting has its own times, and a follow-up is nothing to do.
const takes = it => (it.state === 'open' && !it.meeting ? C.SIZE_SHORT[it.size || 30] || '' : '');
const sizePick = (value, on, props = {}) => el('select', { className: 'size-pick', ariaLabel: 'How long it takes', onchange: e => { const v = +e.target.value; e.target.blur(); on(v); }, ...props }, C.SIZES.map(n => el('option', { value: n, selected: n === (value || 30) }, C.SIZE_LABEL[n])));
// Every area has a colour. The usual ones are fixed, and any other area gets one from its name, the same on every device.
const HUE = { Work: 250, Home: 155, Errands: 60, Money: 195, Health: 22, Music: 300, 'Video & posts': 345, Fun: 110 };
const tint = a => { if (!a || a === 'Other') return '--h:250;--k:.15'; let h = 7; for (const c of a) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `--h:${HUE[a] ?? h % 360};--k:1`; };
const dayName = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short' });
const niceDate = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const areas = () => { const s = new Set(C.AREAS.slice(0, -1)); all().forEach(i => i.area && i.src !== 'undone' && s.add(i.area)); s.add('Other'); return [...s]; };
// A category you add yourself is kept as an item of its own, with the state “area”, so that it reaches every device and stays while it is empty.
const ownArea = a => all().find(x => x.state === 'area' && x.area === a);

// --- the four steps: every open task stands on exactly one ---
// Must and This week are in the week, Someday and Buried only in Plan. They are read from the fields `later`, `must` and `pri`; a day says when, not how important.
const STEPS = ['buried', 'someday', 'week', 'must'], STEP = { must: 'Must', week: 'This week', someday: 'Someday', buried: 'Buried' };
const stepOf = it => (it.later ? (it.pri === 'down' ? 'buried' : 'someday') : it.must ? 'must' : 'week');
const isMust = it => it.state === 'open' && stepOf(it) === 'must';
const isAhead = it => !it.later && !C.visible(it, today); // it has a day after this week and waits for it
const down = (it, pri = '') => ({ later: true, must: false, pri, week: '', day: '', time: '', fresh: false, from: '', carried: 0, ...(it.meeting ? { meeting: false } : {}) });
function setStep(it, to) {
  if (to === 'someday' || to === 'buried') return toPlan(it, to);
  const p = { must: to === 'must', later: false, pri: '', fresh: false }, day = isAhead(it) && to === 'week' ? '' : it.day || '';
  if (it.later) Object.assign(p, { from: '', carried: 0, order: between(anyDay(), Infinity) });
  if (day !== (it.day || '')) Object.assign(p, { day, time: '' });
  if (!series(it)) p.week = C.monday(day || today);
  change(it.id, p, `${STEP[to]}: ${label(it)}`);
}
// What was not done on its day, or in its week, says so until it is finished, moved down or given a later day.
function carriedText(it) {
  if (it.state !== 'open' || it.later || it.meeting) return '';
  const d = it.day && it.day < today ? it.day : it.from, n = it.repeat ? 0 : it.carried || 0;
  if (d) return 'Carried over from ' + (d === C.addDays(today, -1) ? 'yesterday' : d > C.addDays(today, -7) ? dayName(d) : niceDate(d));
  return n ? `Carried over from ${n > 1 ? n + ' weeks ago' : 'last week'}` : '';
}

// The opened task keeps the place it was opened in, whatever is set in it, and moves when it is closed.
function setEdit(id) { if (document.activeElement?.matches('#when, #how, .area-pick')) document.activeElement.blur(); ui.edit = id || null; ui.was = id ? store.items.get(id) || null : null; }
const laid = () => (ui.was ? all().map(x => (x.id === ui.edit && (x.state === 'open' || x.state === 'waiting') ? ui.was : x)) : all());

// --- the lists of the week screen: what waits to be sorted, each day, and this week without a day ---
// Musts without a time come first, then what has a time, then the rest.
const slot = x => x.time || (!x.ev && isMust(x) ? '' : '99'), timed = (a, b) => slot(a).localeCompare(slot(b)) || byOrder(a, b);
const inDump = it => live(it) && !!it.fresh && !it.day && !it.later && !it.meeting;
const dump = (l = all()) => l.filter(inDump).sort((a, b) => (b.order ?? b.created) - (a.order ?? a.created));
const lateFor = it => (it.day < today && !it.meeting ? today : it.day); // a repeat that slipped shows under today
const onDay = (d, l = all()) => l.filter(x => (live(x) && !x.later && x.day && lateFor(x) === d && (x.day >= today || !x.meeting))).sort(timed);
const anyDay = (l = all()) => l.filter(x => inWeek(x) && !inDump(x) && (!x.day || x.day > C.addDays(C.monday(today), 6))).sort((a, b) => !!b.must - !!a.must || byOrder(a, b));
// Follow-ups are a kind of their own: nothing to do, only to look at again. They stand in their own section, the next one to check first.
const isFollow = it => it.state === 'waiting' && shown(it);
const follows = (l = all()) => l.filter(isFollow).sort((a, b) => (a.check || '9').localeCompare(b.check || '9') || byOrder(a, b));
const due = it => !!it.check && it.check <= today;
// Must and This week in Plan are the same tasks as in the week: Any day, and what already has a day in it.
const picked = (l = all()) => new Set([...anyDay(l), ...l.filter(x => live(x) && !x.later && !x.meeting && x.day && x.day <= C.addDays(C.monday(today), 6))].map(x => x.id));
const doneOn = d => all().filter(x => x.state === 'done' && x.doneAt === d && !x.split && shown(x)).sort(byOrder);
// Meetings from the calendars chosen in ••• › Calendar. One that was also typed in shows up once.
const eventOf = e => ({ ...e, ev: true, tag: C.TAGS[e.as] ? e.as : '', area: C.TAGS[e.as] ? 'Work' : e.as });
const typedToo = e => all().some(x => x.meeting && x.state === 'open' && x.day === e.day && x.time === e.time && (x.tag ? x.tag === e.tag : C.same(x.name) === C.same(e.name)));
// The same meeting often stands in two calendars. With the same name, start and end it shows once, under a category other than Other when there is one.
function eventsOn(d) {
  const out = new Map(); if (d < today) return [];
  for (const e of store.events.filter(e => e.day === d && !store.setting('hide ' + e.key)).map(eventOf)) {
    if (!shown(e) || typedToo(e)) continue;
    const k = JSON.stringify([e.name.trim(), e.time, e.end]), was = out.get(k), keys = [...(was?.keys || []), e.key], ids = [...(was?.ids || []), e.id];
    out.set(k, { ...(was && (was.area !== 'Other' || e.area === 'Other') ? was : e), keys, ids });
  }
  return [...out.values()].filter(e => !e.ids.some(id => store.items.get('ev-' + id)?.state === 'done'));
}
// A ticked meeting is kept as a finished item of its own, so that it stays in Done, on every device. Only that one time is ticked, and the calendar is left alone.
// Its id comes from the meeting, so two devices ticking it make one item.
function finishEvent(e) {
  const id = 'ev-' + e.id, p = { name: e.name, area: e.area, tag: e.tag, state: 'done', doneAt: e.day, day: e.day, time: e.time, end: e.end }; ui.event = null;
  if (store.items.has(id)) store.set(id, p); else store.add({ ...p, text: e.name, size: 30, must: false, later: false, repeat: '', check: '', week: '', meeting: true, cal: true, src: 'calendar' }, id); toast('Done', () => store.set(id, { state: 'dropped' })); render();
}
const fromCalendar = (e, more = '') => (e.time ? `${e.time}–${e.end}` : 'All day') + ', from your calendar' + more;
const calendarIcon = () => el('span', { className: 'cal-mark', title: 'From your calendar', role: 'img', ariaLabel: 'From your calendar' }, icon('calendar'));
// Meetings hidden for good, by name: a meeting from two calendars is one line here too.
function hiddenMeetings() {
  const by = new Map();
  for (const [k, name] of store.config) if (String(k).startsWith('hide ') && name) { const e = store.events.find(e => 'hide ' + e.key === k); if (ui.hide && !(e && shown(eventOf(e)))) continue; by.set(name, [...(by.get(name) || []), k]); }
  return [...by];
}
function hideEvent(e) {
  ui.event = null; e.keys.forEach(k => store.setSetting('hide ' + k, e.name));
  toast(`Hidden every time: ${e.name}`, () => e.keys.forEach(k => store.setSetting('hide ' + k, '')), ['See hidden', showHidden]); render();
}
function showHidden() {
  const l = hiddenMeetings();
  show(el('h2', {}, 'Hidden meetings'), el('p', { className: 'small' }, l.length ? 'They are still in your calendar. The app just doesn’t show them.' : 'Nothing is hidden.'),
    l.map(([name, keys]) => el('div', { className: 'hidden-one' }, el('span', {}, name), act('Show again', () => { keys.forEach(k => store.setSetting(k, '')); render(); showHidden(); }))), el('div', { className: 'acts end' }, act('Close', () => dlg.close(), 'main')));
}
const REPEAT = { daily: 'every day', weekly: 'every week', monthly: 'every month', yearly: 'every year' };
const UNIT = { daily: 'days', weekly: 'weeks', monthly: 'months', yearly: 'years' };
const repeats = x => (x.every > 1 && UNIT[x.repeat] ? `every ${x.every} ${UNIT[x.repeat]}` : REPEAT[x.repeat] || '');
const clock = () => new Date().toTimeString().slice(0, 5);
const parseOne = t => { const { days, implied, ...o } = C.parse(String(t), today, model, clock()); return o; };
const dayFor = time => (time < clock() ? C.addDays(today, 1) : today); // a time without a day: today, or tomorrow once it has passed
const dayText = d => (d === today ? 'Today' : `${dayName(d)}${d > C.addDays(today, 6) || d < today ? ' ' + niceDate(d) : ''}`);
const daysFrom = (d, n) => Array.from({ length: n }, (_, i) => C.addDays(d, i));

// --- changes, always with an undo ---
let undo = null, toastT;
function toast(text, back, also) { // also: a second choice, such as “Delete all”
  undo = back || null; const t = $('toast');
  t.replaceChildren(el('span', {}, text)); if (also) t.append(el('button', { id: 'also', onclick: () => { t.classList.remove('on'); also[1](); } }, also[0])); if (back) t.append(el('button', { id: 'undo', onclick: doUndo }, 'Undo'));
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 7000);
}
function doUndo() { const u = undo; undo = null; $('toast').classList.remove('on'); if (u) { u(); render(); } }
function change(id, patch, text) {
  const before = store.set(id, patch); if (!before) return;
  if (text) toast(text, () => store.set(id, before));
  render();
}
// Sorting goes on by itself: once a task leaves the dump, the one below it opens. A second tap right after is not meant for that one.
let movedOn = 0;
function nextOf(it) { const l = dump(laid()); const i = l.findIndex(x => x.id === it.id); return i < 0 ? null : l[i + 1]; }
function nextUp(it) { const n = nextOf(it); setEdit(n?.id); if (n) { movedOn = performance.now(); ui.scroll = true; } }
document.addEventListener('click', e => { if (performance.now() - movedOn < 300 && e.target.closest('.edit')) stop(e); }, true);
// One time of a repeat, taken out of the series as a task of its own. The series goes on to its next date.
function takeOne(it, extra) {
  const next = C.nextDue(it, today), before = store.set(it.id, { day: next, week: '', missed: 0, ...(extra.state === 'done' ? { lastDone: today, must: false } : {}) });
  const copy = store.add({ text: it.text, name: it.name, area: it.area, tag: it.tag || '', size: it.size, state: 'open', must: false, later: false, day: '', time: '', repeat: '', check: '', meeting: false, week: C.monday(today), src: 'repeat', ...extra });
  return { next, back: () => { store.set(copy.id, { state: 'dropped', src: 'undone' }); if (before) store.set(it.id, before); } };
}
// The tick is saved at once. The row stays for a moment while it is crossed out, and then moves to its place among the finished ones.
const calm = matchMedia('(prefers-reduced-motion:reduce)'), todo = () => onDay(today).filter(x => !x.meeting).length;
function complete(r, save) {
  if (r.classList.contains('done')) return; // a second tap on the same box
  const b = r.querySelector('.tick').getBoundingClientRect(), from = { x: b.left + b.width / 2, y: b.top + b.height / 2 }, had = todo(), must = r.classList.contains('must'), panel = !!r.closest('.dump, .card'), name = r.querySelector('button.name>.emo+span');
  r.classList.add('done'); if (!calm.matches) { r.classList.add('just'); if (name) name.firstChild.replaceWith(el('span', { className: 'strike' }, name.firstChild.textContent)); }
  ui.hold = true; try { save(); } finally { ui.hold = false; }
  const last = had > 0 && !todo(); if (last) $('toast').querySelector('span').textContent += '. That was all for today'; if (!calm.matches) straw(from, last ? 22 : must ? 14 : 8, panel);
  clearTimeout(ui.settle); ui.settle = setTimeout(() => { settle(); Donkey.feed(from, last); }, calm.matches ? 130 : 460);
}
function straw({ x, y }, n, panel) {
  const box = document.body.appendChild(el('div', { ariaHidden: 'true' }));
  for (let i = 0; i < n; i++) {
    const a = (i + Math.random()) / n * 6.283, far = (n > 8 ? 34 : 24) + Math.random() * (n > 14 ? 60 : 24), dx = Math.cos(a) * far, dy = Math.sin(a) * far, turn = Math.random() * 360, at = (k, t, s) => `translate(${x + dx * k}px, ${y + dy * k + t}px) rotate(${turn + k * 160}deg) scale(${s})`;
    box.append(el('i', { className: 'bit' + (panel ? ' in' : '') })); box.lastChild.animate([{ transform: at(.25, 0, .4), opacity: 1 }, { transform: at(.9, -4, 1), opacity: 1, offset: .75 }, { transform: at(1.05, 16, .7), opacity: 0 }], { duration: 620 + Math.random() * 240, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
  }
  setTimeout(() => box.remove(), 900);
}
// Draws the page again, and lets the rows glide to their new places.
function settle() {
  const rows = () => [...main.querySelectorAll('.row[data-id], .row[data-done]')].map(n => [n.dataset.id || n.dataset.done, n, n.getBoundingClientRect()]), was = new Map(rows().map(([id, , b]) => [id, b]));
  if (ui.edit) movedOn = performance.now(); render(); if (calm.matches) return;
  for (const [id, n, b] of rows()) { const a = was.get(id), d = a && a.top - b.top; if (d && Math.abs(d) < 420 && Math.abs(a.left - b.left) < 20) n.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,0,.2,1)' }); else if (!a && n.dataset.done) n.animate([{ opacity: 0 }, { opacity: 1 }], 260); }
}
const series = it => !!it.repeat && !!it.day && it.state === 'open';
function finish(it) {
  if (it.repeat) { const { next, back } = takeOne(it, { state: 'done', doneAt: today, day: it.day, time: it.time || '' }); toast(`Done. Back ${niceDate(next)}`, back); return render(); }
  change(it.id, { state: 'done', doneAt: today }, 'Done');
}
const drop = it => change(it.id, { state: 'dropped' }, `Deleted ${label(it)}`);
// Deleting a repeat leaves out this one time; deleting all of them is offered next to it.
function skip(it) {
  const before = store.set(it.id, { day: C.nextDue(it, today), week: '', missed: 0 });
  toast(`Skipped once: ${label(it)}`, () => before && store.set(it.id, before), ['Delete all', () => { if (before) store.set(it.id, before); drop(it); }]); render();
}
const remove = it => (series(it) ? skip(it) : drop(it));
// A task whose event you deleted in the calendar goes here too, and one time of a repeat is skipped. The script only marks these. Undo brings the event back as well.
function calendarDeletes() {
  if (document.hidden) return; const back = [], names = [], often = [];
  for (const it of all()) {
    if (it.state !== 'open' || !it.nocal || !it.gone || it.id === ui.edit) continue;
    const t = it.t || {}, newer = Math.max(t.day || 0, t.time || 0) > (t.nocal || 0) && (it.day || !it.from); // given another time since, and not just moved on by a new day
    if (newer) { store.set(it.id, { gone: '' }); continue; }
    const again = { state: 'open', day: it.day, time: it.time || '', gone: '', nocal: false };
    if (series(it)) { store.set(it.id, { day: C.nextDue(it, today), week: '', missed: 0, gone: '', nocal: false }); often.push(it); } else store.set(it.id, { state: 'dropped', gone: '' });
    back.push(() => store.set(it.id, again)); names.push(shown(it) ? label(it) : 'a work task');
  }
  if (!names.length) return;
  const undoAll = () => back.forEach(f => f()), one = names.length === 1;
  toast(`${one && often.length ? 'Skipped once' : 'Deleted'}, as in your calendar: ${one ? names[0] : names.length + ' tasks'}`, undoAll, one && often.length && ['Delete all', () => { undoAll(); drop(store.items.get(often[0].id)); }]);
}
// Unticking a repeat that was just finished takes the series back to that time.
function reopen(it) {
  if (it.cal) return change(it.id, { state: 'dropped' }, `Not done: ${label(it)}`);
  const s = it.src === 'repeat' && it.day && all().find(x => x.repeat && x.state === 'open' && x.text === it.text && x.area === it.area && x.lastDone === it.doneAt);
  if (!s) return reopenOne(it);
  const a = store.set(it.id, { state: 'dropped', src: 'undone' }), b = store.set(s.id, { day: it.day, lastDone: '' });
  toast(`${label(s)} is open again`, () => { store.set(it.id, a); if (b) store.set(s.id, b); }); render();
}
const reopenOne = it => change(it.id, { state: 'open', doneAt: '', day: '', time: '', later: false, must: !!it.must && !it.later, pri: '', week: C.monday(today), fresh: false }, `${label(it)} is open again`);
function restore(it) {
  const state = it.doneAt ? 'done' : it.check ? 'waiting' : 'open', old = state === 'open' && it.day && it.day < today && !it.repeat;
  change(it.id, { state, ...(it.nocal ? { nocal: false } : {}), ...(old ? { day: '', time: '', from: it.from || it.day } : {}), ...(state === 'open' && !it.later ? { week: C.monday(today) } : {}) }, `${label(it)} is back`);
}
// Give a task a day, or '' for some time this week. A task from the dump brings up the next one, so the dump can be sorted in one go.
function plan(it, day, extra = {}) {
  const to = day ? onDay(day) : anyDay();
  if (series(it)) {
    setEdit(); // one time of it leaves the series, so there is nothing left to set here
    if (day === lateFor(it)) return change(it.id, extra) ?? render();
    const all = () => { back(); change(it.id, { day: day || it.day, missed: 0, ...('time' in extra ? { time: extra.time } : {}) }, `Moved all: ${label(it)}`); };
    const { back } = takeOne(it, { day, time: day ? it.time : '', must: isMust(it), meeting: !!it.meeting && !!day, week: C.monday(day || today), src: 'once', ...extra });
    toast(`Moved once: ${label(it)}`, back, day && ['Move all', all]); return render();
  }
  const again = it.later || day > today; // a new start, so it no longer counts as carried over
  change(it.id, { day, time: day ? it.time : '', later: false, must: isMust(it), pri: '', ...(again ? { from: '', carried: 0 } : {}), fresh: false, state: 'open', check: '', week: C.monday(day || today), order: between(to.filter(x => x.id !== it.id), Infinity), ...extra }, day ? `${dayText(day)}: ${label(it)}` : `This week: ${label(it)}`);
}
function toPlan(it, to = 'someday') {
  if (series(it)) { setEdit(); return skip(it); }
  change(it.id, down(it, to === 'buried' ? 'down' : ''), `${STEP[to]}: ${label(it)}`);
}

// --- adding ---
// `at` is the place it was typed in, when that is not the box at the top: { day }, { any }, { follow } or { area }.
function addText(raw, at) {
  const list = C.parseNote(raw, today, model, clock(), at?.day); if (!list.length) return;
  if (at?.area) for (const o of list) { o.area = at.area; if (at.area !== 'Work') o.tag = ''; if (!o.day && !o.repeat && o.state === 'open') o.later = true; }
  for (const o of list) if (o.must) o.later = false; // “!” puts it in this week, also when typed in Plan
  if (at?.follow) for (const o of list) if (o.state === 'open') C.followUp(o, today);
  const known = new Map(all().filter(i => i.state === 'open' || i.state === 'waiting').map(i => [C.same((i.tag || '') + ' ' + i.name), i]));
  const made = [], moved = [], already = [], wk = C.monday(today);
  for (const o of list) {
    const key = C.same((o.tag || '') + ' ' + o.name), old = known.get(key);
    if (old && !o.meeting && !o.repeat) {
      const p = {}; if (old.later && !o.later) Object.assign(p, { later: false, must: false, pri: '', from: '', carried: 0, week: wk, fresh: !at }); if (at?.area && old.area !== at.area) { p.area = at.area; p.tag = o.tag; } if (at?.any && old.fresh) p.fresh = false; if (o.must) p.must = true; if (o.day) { p.day = o.day; p.time = o.time; if (at) Object.assign(p, { later: false, fresh: false, week: C.monday(o.day) }); }
      if (o.state === 'waiting' && old.state === 'open') Object.assign(p, asFollow(o.check));
      const b = store.set(old.id, p); if (b) moved.push([old.id, b]); else already.push(old); continue;
    }
    const it = store.add({ ...o, week: o.later ? '' : wk, fresh: !at && !o.later && !o.meeting && !o.day && o.state === 'open', src: 'typed' }); known.set(key, it); made.push(it);
  }
  // In a section, new tasks come first, in the order they were typed.
  if (at && !at.follow) made.forEach((it, i) => { const l = (it.later ? all().filter(x => x.area === it.area && x.later) : it.day ? onDay(it.day) : anyDay().filter(x => !!x.must === !!it.must)).filter(x => !made.includes(x) && !x.time); if (l.length) store.set(it.id, { order: Math.min(...l.map(x => x.order ?? x.created)) - 1000 * (made.length - i) }); });
  const parts = [made.length && (made.length > 1 ? `Added ${made.length} tasks` : inWeek(made[0]) ? `Added ${label(made[0])}` : !shown(made[0]) ? 'Added to Work, which is hidden' : `Added to ${made[0].state === 'waiting' ? 'Follow-ups' : made[0].later ? 'Someday' : `${dayName(made[0].day)} ${niceDate(made[0].day)}`}`), moved.length && `${moved.length} already there, updated`, already.length && `${already.length} already on your list`].filter(Boolean);
  const ids = [...made, ...already].map(i => i.id).concat(moved.map(([id]) => id)), hid = ids.map(id => store.items.get(id)).find(x => x.later && shown(x));
  const away = ui.screen !== 'week' && ids.some(id => !store.items.get(id).later);
  const text = parts.join(', '), back = made.length || moved.length ? () => { made.forEach(i => store.set(i.id, { state: 'dropped' })); moved.forEach(([id, b]) => store.set(id, b)); } : null;
  const show = (l, screen) => ['Show', () => { reveal(l, screen); if (back) toast(text, back); }]; // Undo stays within reach
  toast(text, back, away ? show(ids, 'week') : hid && ui.screen !== 'all' && show([hid.id], 'all'));
  if (at) { ui.lit = new Set(ids); render(); unlight(); return; }
  if (away) render(); else reveal(ids, ui.screen); // adding never leaves the screen you are on
}
function guess() {
  const v = input.value; input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight + 4, innerHeight * .4) + 'px';
  matches(v);
  const show = t => { $('guess').textContent = t; document.body.style.setProperty('--add', $('add').offsetHeight + 'px'); }; // the page starts below the box, however tall it gets
  if (!v.trim()) return show('');
  const list = C.parseNote(v, today, model, clock()), o = list[0];
  if (!o || list.some(x => x.text !== o.text)) return show(`${list.length} tasks`);
  const typed = v.trim().replace(C.codeStart(), ''), many = list.length > 1; // one line on several weekdays
  show([o.name !== typed && `“${o.name}”`, emo(o) + ' ' + o.area, o.must && 'must',
    many ? `every ${list.map(x => dayName(x.day)).join(', ')} ${o.time}`.trim() : o.state === 'waiting' ? 'follow-up, check ' + niceDate(o.check) : o.later && !o.must ? 'someday' : o.day ? `${dayName(o.day)} ${niceDate(o.day)} ${o.time}`.trim() : 'this week',
    !many && (o.every > 1 ? repeats(o) : o.repeat), !o.meeting && o.state !== 'waiting' && C.SIZE_LABEL[o.size]].filter(Boolean).join(' · '));
}
// The box stays out of the way until it is asked for: the + button, or on a computer any letter. It closes when it is left empty.
// Text left over from last time comes back selected, so typing replaces it.
function adding(on) { const was = document.body.classList.contains('adding'); document.body.classList.toggle('adding', on); if (!on) return input.blur();
  if (!was) { if (innerWidth < 1000 || ui.screen !== 'week') scrollTo(0, 0); const n = document.querySelector('.now'); if (n) n.scrollTop = 0; } input.focus({ preventScroll: true }); if (!was) input.select(); }
$('plus').onclick = () => adding(true);
input.addEventListener('blur', () => setTimeout(() => { if (!input.value.trim() && !$('add').contains(document.activeElement)) adding(false); }, 200)); // after the tap that caused it, so nothing moves under the finger
// The message stays above the keyboard of a phone.
if (window.visualViewport) for (const n of ['resize', 'scroll']) visualViewport.addEventListener(n, () => document.body.style.setProperty('--kb', Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop) + 'px'));
input.addEventListener('input', () => { $('toast').classList.remove('on'); guess(); });
input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
$('add').addEventListener('submit', e => { e.preventDefault(); submit(); });
function submit() { const v = input.value; if (!v.trim()) return; input.value = ''; guess(); addText(v); input.focus(); }

// Typing straight into a section: the + next to its name opens a line there. Return adds and stays for the next one, and an empty line closes.
const plusHere = (key, name, at) => el('button', { className: 'plus-here', title: `Add to ${name}`, ariaLabel: `Add to ${name}`, onclick: e => { e.stopPropagation(); quickOpen(key, name, at); } }, icon('plus'));
const quickRow = key => (ui.quick?.key === key ? ui.quick.row : null);
function quickOpen(key, name, at) {
  if (ui.quick) quickClose(); saveName(); setEdit(); adding(false); ui.event = null;
  const box = el('input', { placeholder: `Add to ${name}`, ariaLabel: `Add to ${name}`, autocomplete: 'off', autocapitalize: 'off', enterKeyHint: 'done' }), q = ui.quick = { key, at, input: box };
  const add = v => { box.value = ''; addText(v, at); };
  q.row = el('div', { className: 'row quick' }, el('span', { className: 'tick', ariaHidden: 'true' }), box, el('button', { type: 'button', className: 'quick-go', ariaLabel: 'Add', onpointerdown: e => e.preventDefault(), onclick: () => { if (box.value.trim()) add(box.value); else quickClose(); } }, icon('up')));
  box.onkeydown = e => { if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); if (box.value.trim()) add(box.value); else quickClose(); } else if (e.key === 'Escape') { e.stopPropagation(); box.value = ''; quickClose(); } };
  box.oninput = () => { $('toast').classList.remove('on'); };
  box.onpaste = e => { const t = e.clipboardData.getData('text'); if (/\n\s*\S/.test(t)) { e.preventDefault(); add(box.value + t); } };
  box.onblur = () => setTimeout(() => { if (ui.quick === q && document.activeElement !== box) quickClose(); }, 200); // after the tap that left it, so nothing moves under the finger
  if (at.area) ui.open['area:' + at.area] = true;
  if (at.follow) ui.open.follow = true;
  render(); box.focus({ preventScroll: touch.matches }); aboveKeyboard(q.row);
}
function quickClose() { const q = ui.quick; if (!q) return; ui.quick = null; const v = q.input.value.trim(); if (v) addText(v, q.at); else render(); }

// Brings tasks into view on the screen where they are, and lights them up for a moment.
let litT;
function unlight() { clearTimeout(litT); litT = setTimeout(() => { ui.lit = null; document.querySelectorAll('.lit').forEach(n => n.classList.remove('lit')); }, 2500); }
function reveal(ids, screen) {
  const l = ids.map(id => store.items.get(id)), from = C.addDays(C.monday(today), 7); ui.lit = new Set(ids); saveName(); setEdit(); ui.screen = screen;
  if (screen === 'week' && l.some(x => x.day >= from && x.day < C.addDays(from, 7))) ui.open.next = true;
  if (screen === 'week' && l.some(inDump)) ui.open.dump = true;
  if (screen === 'week' && l.some(x => anyDay().indexOf(x) >= anyMax())) ui.open.any = true;
  if (screen === 'week' && l.some(isFollow)) ui.open.follow = ui.open.follows = true;
  if (screen === 'all') for (const x of l) ui.open['area:' + x.area] = ui.open['a:' + x.area] = ui.open['b:' + x.area] = ui.open['c:' + x.area] = true;
  render(); unlight();
  const n = document.querySelector('.row.lit'); if (!n) return;
  const b = n.getBoundingClientRect(), open = document.body.classList.contains('adding'), top = (open ? $('add') : document.querySelector('header')).getBoundingClientRect().bottom, end = (visualViewport?.height || innerHeight) - 70;
  if (!n.closest('.now') || innerWidth < 1000) { if (b.top < top && !(innerWidth >= 1000 && screen === 'week') || b.top < 0 || b.bottom > end) scrollBy(0, b.top - Math.max(top, 0) - 24); }
}

// Tasks you already have, offered while you type.
function matches(v) {
  const q = C.same(v.trim().replace(C.codeStart(), '')), box = $('match'); box.replaceChildren();
  if (q.length < 2 || v.includes('\n')) return;
  const ws = q.split(' '), seen = new Set(), wk = C.monday(today);
  const hits = all().filter(x => shown(x) && x.state !== 'dropped' && x.state !== 'area' && !x.meeting).map(x => ({ x, n: C.same(x.name) })).filter(({ n }) => n !== q && ws.every(w => (' ' + n).includes(' ' + w)))
    .sort((a, b) => (a.x.state === 'done') - (b.x.state === 'done') || !a.n.startsWith(q) - !b.n.startsWith(q) || b.x.created - a.x.created).filter(({ n }) => !seen.has(n) && seen.add(n)).slice(0, 3);
  for (const { x } of hits) {
    const where = x.state === 'done' ? 'again' : x.state === 'waiting' ? 'follow-up' : STEP[stepOf(x)].toLowerCase();
    box.append(el('button', { type: 'button', className: 'chip', onpointerdown: e => e.preventDefault(), onclick: () => {
      input.value = ''; guess();
      if (x.state === 'done') { const n = store.add({ text: x.text, name: x.name, area: x.area, tag: x.tag || '', size: x.size, state: 'open', must: false, later: false, day: '', time: '', repeat: '', check: '', meeting: false, week: wk, fresh: true, src: 'typed' }); toast(`Added ${label(n)}`, () => store.set(n.id, { state: 'dropped' })); render(); }
      else if (x.later && x.state === 'open') change(x.id, { later: false, must: false, pri: '', from: '', carried: 0, week: wk, fresh: true }, `${label(x)} is waiting to be sorted`); else { adding(false); reveal([x.id], isAhead(x) && x.day > C.addDays(C.monday(today), 13) ? 'all' : 'week'); open(x.id); }
    } }, label(x), el('span', {}, where)));
  }
}

// --- order within a list ---
const at = x => x.order ?? x.created;
const between = (l, i) => (!l.length ? Date.now() : i <= 0 ? at(l[0]) - 1000 : i >= l.length ? at(l[l.length - 1]) + 1000 : (at(l[i - 1]) + at(l[i])) / 2);
// Musts come first among the tasks without a day, so a place between two musts makes a must.
const mustAt = (it, l, i) => (l[i]?.must ? true : l[i - 1] && !l[i - 1].must ? false : !!it.must);
// On a day a task moves within its own step: the musts, or the rest.
// When all of Any day is shown, it stands by category, with the musts first. A task then moves among the musts and its own category.
const grouped = () => !!ui.open.any && anyDay().length > anyMax() + 1;
const among = (it, l) => (it.day ? l.filter(x => !!x.must === !!it.must) : !grouped() ? l : l.filter(x => x.must || x.area === it.area));
function bump(it, dir) { // with the keyboard: Alt and an arrow
  const all = (it.day ? onDay(lateFor(it)) : anyDay()).filter(x => !x.time), l = among(it, all), to = l[l.findIndex(x => x.id === it.id) + dir], rest = all.filter(x => x.id !== it.id); if (!to || !l.includes(it)) return;
  const i = rest.indexOf(to) + (dir > 0 ? 1 : 0);
  change(it.id, { order: between(rest, i), ...(it.day ? {} : { must: mustAt(it, rest, i) }) }, null);
  document.querySelector(`.row[data-id="${it.id}"] .name`)?.focus({ preventScroll: true });
}

// --- rows ---
const ICON = { calendar: 'M5 6.5h14v13H5zM5 10.5h14M9 4v4M15 4v4', hide: 'M3.5 12s3-5.5 8.5-5.5 8.5 5.5 8.5 5.5-3 5.5-8.5 5.5S3.5 12 3.5 12M12 9.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4M5 19 19 5', bin: 'M4 7h16M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10.2 11v5M13.8 11v5', plus: 'M12 5v14M5 12h14', up: 'M12 19V5.5M6 11.5l6-6 6 6', fold: 'M6 15l6-6 6 6', down: 'M12 5v13.5M6 12.5l6 6 6-6', check: 'M5 12.5l4.5 4.5L19 7.5' };
const icon = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[n]); s.append(p); return s; };
const tick = (it, r) => el('button', { className: 'tick', ariaLabel: 'Done: ' + it.name, onclick: () => complete(r(), () => { if (ui.edit === it.id) nextUp(it); else setEdit(); finish(it); }) });
const bin = it => el('button', { className: 'bin', title: 'Delete', ariaLabel: 'Delete ' + it.name, onclick: () => { if (ui.edit === it.id) nextUp(it); else setEdit(); remove(it); } }, icon('bin'));
// The arrows move a task one step up or down, the same everywhere. A repeat can't leave the week, and a task that waits for a later day has none.
function arrows(it) {
  if (it.state !== 'open' || it.meeting || isAhead(it)) return null;
  const i = STEPS.indexOf(stepOf(it)), low = series(it) ? 2 : 0;
  return [['up', i + 1], ['down', i - 1]].map(([n, to]) => { const s = to >= low && STEPS[to], text = s ? 'Move to ' + STEP[s] : ''; return el('button', { className: 'rank', title: text, ariaLabel: text + ': ' + it.name, disabled: !s, onclick: () => { saveName(); setEdit(); setStep(store.items.get(it.id), s); } }, icon(n)); });
}
function row(it, opt = {}) {
  if (ui.edit === it.id) return editor(store.items.get(it.id));
  const sub = [opt.sub, carriedText(it)].filter(Boolean).join(' · ');
  const meta = opt.meta ?? (it.state === 'waiting' ? checkText(it) : it.time || '');
  const r = el('div', { className: 'row' + (isMust(it) ? ' must' : '') + (opt.cls ? ' ' + opt.cls : '') + (ui.lit?.has(it.id) ? ' lit' : ''), style: tint(it.area) }, tick(it, () => r),
    el('button', { className: 'name', onclick: () => open(it.id), onkeydown: e => { if (e.altKey && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); bump(it, e.key === 'ArrowUp' ? -1 : 1); } } }, named(it, sub)), el('span', { className: 'meta' }, meta, takes(it) && meta && ' · ', takes(it) && el('span', { className: 'takes', title: 'Takes ' + C.SIZE_LABEL[it.size || 30] }, takes(it))), arrows(it), bin(it));
  r.dataset.id = it.id; return r;
}
// A meeting from the calendar has nothing to tick. Tapping it shows how long it takes, and lets you hide it.
// A tap on a meeting only tells more about it: it is changed in the calendar, not here.
const eventName = (e, id, on) => el('button', { className: 'name', ariaExpanded: String(on), onclick: () => { saveName(); setEdit(); ui.event = on ? null : id; render(); } }, named(e, on && fromCalendar(e, '. Change it there.')));
function eventRow(e) {
  const gone = e.day === today && e.time && (e.end || e.time) <= clock(), on = ui.event === e.id;
  const r = el('div', { className: 'row event' + (gone ? ' gone' : '') + (on ? ' on' : ''), style: tint(e.area) },
    el('button', { className: 'tick', ariaLabel: 'Done: ' + e.name, onclick: () => complete(r, () => { saveName(); setEdit(); finishEvent(e); }) }),
    eventName(e, e.id, on), on ? act('Hide', () => hideEvent(e)) : [el('span', { className: 'meta' }, calendarIcon(), e.time && '\u2002' + e.time), el('button', { className: 'bin', title: 'Hide every time', ariaLabel: 'Hide ' + e.name, onclick: () => hideEvent(e) }, icon('hide'))]);
  return r;
}
// A finished task: its box is ticked, and unticking it opens the task again.
const doneRow = (it, meta = '') => {
  if (it.cal) return el('div', { className: 'row done event' }, untick(it), eventName(it, it.id, ui.event === it.id), el('span', { className: 'meta' }, calendarIcon(), meta && '\u2002' + meta), el('span', { className: 'bin none' }));
  if (ui.edit === it.id) return doneEditor(it);
  return el('div', { className: 'row done', 'data-done': it.id }, untick(it), el('button', { className: 'name', onclick: () => open(it.id) }, named(it)), el('span', { className: 'meta' }, meta), bin(it));
};
const untick = it => el('button', { className: 'tick', title: 'Not done after all', ariaLabel: 'Reopen ' + it.name, onclick: () => { saveName(); setEdit(); reopen(store.items.get(it.id)); } });

// A tapped task opens where it stands: rename it, give it a day, file it, finish it or delete it.
// The name is ready to be changed at once. Focusing within the tap is what makes an iPhone show its keyboard.
const touch = matchMedia('(hover:none)');
function open(id) {
  saveName(); setEdit(id); ui.scroll = true; render(); const i = $('name'); if (!i) return;
  i.focus({ preventScroll: true }); i.setSelectionRange(i.value.length, i.value.length);
  aboveKeyboard(i.closest('.edit'));
}
// The keyboard takes the lower half of a phone, so what is being typed in moves up when it would be covered.
function aboveKeyboard(n) { const b = n.getBoundingClientRect(), top = document.querySelector('header').offsetHeight; if (touch.matches && b.bottom > innerHeight * .5) scrollBy(0, b.top - top - (n.classList.contains('quick') ? 56 : 12)); }
function close() { saveName(); setEdit(); render(); }
function saveName() {
  const i = $('name'), it = i && store.items.get(i.dataset.id), v = i?.value.trim(); if (!it) return; saveTime(); saveHow(); if (!v) i.value = it.name; if (!v || v === it.name) return;
  const b = store.set(it.id, { name: v }); if (b) { toast('Renamed', () => store.set(it.id, b)); }
}
function saveTime() {
  const i = $('when'), it = i && store.items.get(i.dataset.id), v = i?.value; if (!it || v === (it.time || '')) return;
  const day = v && !it.day ? dayFor(v) : it.day, b = store.set(it.id, { time: v, ...(day !== it.day ? { day, later: false, must: isMust(it), pri: '', fresh: false, week: C.monday(day) } : {}) });
  if (b) { toast(v ? `${dayText(day)} ${v}: ${label(it)}` : `No time: ${label(it)}`, () => store.set(it.id, b)); }
}
// --- follow-ups: what one means and how to check it, in your own words, for Claude ---
const asFollow = check => ({ state: 'waiting', check, day: '', time: '', week: '', later: false, fresh: false, from: '', carried: 0 });
const checkText = it => (!it.check ? '' : due(it) ? 'check today' : 'check ' + niceDate(it.check));
const questions = id => [...store.sugg.values()].filter(s => s.ask && s.item === id && s.state === 'new');
const asks = it => (it.how || it.nocheck ? null : questions(it.id)[0]);
const newsOn = it => [...store.sugg.values()].filter(s => s.news && s.item === it.id && s.state === 'new');
// An explanation, or “leave it alone”, also settles what Claude asked about that task.
function tell(id, patch, text) {
  const b = store.set(id, patch), open = questions(id); if (!b) return; open.forEach(s => store.setSugg(s.id, 'accepted')); if (ui.how) delete ui.how[id];
  toast(text, () => { store.set(id, b); open.forEach(s => store.setSugg(s.id, 'new')); });
}
function saveHow() {
  const i = $('how'), it = i && store.items.get(i.dataset.id), v = i?.value.trim(); if (!it || v === (it.how || '')) return;
  tell(it.id, { how: v, nocheck: false }, v ? 'Saved for Claude’s next look' : 'Explanation removed');
}
const leaveAlone = it => { tell(it.id, { nocheck: true }, `Claude leaves this one alone: ${label(it)}`); render(); };
const HOW = 'What is it, and how can it be checked? e.g. “Refund for my headphones, look for mail from the shop”';
// What is typed is kept while the page is drawn again. Drawing waits until the box is left, so that the keyboard stays.
const howBox = (it, props) => { ui.how = ui.how || {}; return el('textarea', { className: 'how', rows: 3, placeholder: HOW, ariaLabel: 'How to check ' + it.name, value: ui.how[it.id] ?? (it.how || ''), 'data-id': it.id, oninput: e => { ui.how[it.id] = e.target.value; }, ...props }); };
const redraw = () => setTimeout(render, 250); // later, so that the tap that left it still lands
const toFollow = it => change(it.id, asFollow(C.addDays(today, 7)), `Moved to Follow-ups: ${label(it)}`);
const atTime = iso => { const d = new Date(iso), day = C.iso(d), t = d.toTimeString().slice(0, 5).replace(/^0/, ''); return (day === today ? 'today' : day === C.addDays(today, -1) ? 'yesterday' : niceDate(day)) + ' at ' + t; };
// What Claude knows about a follow-up, right under it: news to answer, a question, or when it last looked and what it found.
function followRow(it) {
  const ask = ui.edit !== it.id && asks(it), news = newsOn(it), seen = store.checks.find(c => c.item === it.id), quiet = isWork(it) ? 'Claude doesn’t look into work' : it.nocheck ? 'Claude leaves it alone' : '';
  const lines = quiet ? [quiet] : [it.news, seen ? `Checked ${atTime(seen.at)}: ${seen.found}` : store.can.checks && 'Not checked yet'].filter(Boolean);
  return el('div', { className: 'follow-up' }, row(it, { cls: due(it) ? 'due' : '' }), el('div', { className: 'from-claude' },
    news.map(s => el('div', { className: 'told' }, el('p', {}, el('b', {}, 'News: '), s.news, noteOf(s)), el('div', { className: 'pair' }, act('Done', () => settleNews(s, { state: 'done', doneAt: today }, 'Done')), act('This week', () => settleNews(s, { news: s.news, state: 'open', check: '', later: false, week: C.monday(today) }, `This week: ${label(it)}`)), act('Keep waiting', () => settleNews(s, { news: s.news }, 'Still in Follow-ups'))))),
    ask && el('div', { className: 'told' }, el('p', {}, el('b', {}, 'Claude asks: '), ask.ask), el('div', { className: 'pair' }, act('Answer', e => { e.stopPropagation(); open(it.id); $('how')?.focus(); }), act('Don’t check it', () => leaveAlone(it)))),
    lines.map(t => el('p', { className: 'small' }, t))));
}
function followUps(wide) {
  const calls = x => newsOn(x).length + !!asks(x), l = follows(laid()).sort((a, b) => !!calls(b) - !!calls(a)), n = l.filter(due).length, news = l.filter(x => newsOn(x).length).length, asked = l.filter(asks).length, open = ui.open.follow ?? (wide || news + asked > 0);
  return el('section', { className: 'follow' }, el('h2', {}, el('button', { className: 'toggle', ariaExpanded: String(open), onclick: () => { ui.open.follow = !open; render(); } }, 'Follow-ups', el('span', { className: 'n' }, [l.length || '', news && `${news} with news`, asked && `${asked} question${asked > 1 ? 's' : ''}`, !news && !asked && n && `${n} to check`].filter(Boolean).join(' · '))), plusHere('follow', 'Follow-ups', { follow: true })),
    quickRow('follow'), open && foldList('follows', l, 8, followRow), open && !l.length && el('p', { className: 'small' }, 'Things you wait for, such as a refund. Claude looks for news in your email.'), open && l.length > 0 && followFoot());
}
function followFoot() {
  if (ui.asking.follow) return el('p', { className: 'small foot-note', role: 'status' }, 'Claude is checking your email. This takes a minute or so.');
  if (store.loaded && !store.can.checks) return el('p', { className: 'small foot-note' }, 'The app can’t show what Claude checked yet. ', el('button', { className: 'link', type: 'button', onclick: () => updateScript('Then every follow-up shows when Claude last checked it and what it found.') }, 'Update the script'));
  // The button is there from the start. Until the job is connected it leads to the place where that is done.
  return [store.looked.follow && el('p', { className: 'small foot-note' }, `Claude last checked ${atTime(store.looked.follow)}`), store.loaded && el('button', { className: 'fold ask', type: 'button', onclick: () => (store.can.follow ? askClaude('follow') : claudeSettings('follow')) }, 'Ask Claude to check now')];
}
// The part of an opened follow-up that is about Claude.
function howPart(it, now) {
  if (isWork(it)) return el('p', { className: 'small about' }, 'Claude doesn’t look into work follow-ups.');
  const ask = asks(it);
  return [!it.nocheck && ask && el('p', { className: 'small about' }, 'Claude asks: ' + ask.ask), !it.nocheck && el('label', { className: 'small about', htmlFor: 'how' }, 'How Claude should check it'), !it.nocheck && howBox(it, { id: 'how', onblur: () => { saveHow(); redraw(); }, onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); delete ui.how[it.id]; e.target.value = it.how || ''; close(); } } }),
    !it.nocheck && store.loaded && !store.can.ask && el('p', { className: 'small about' }, 'Claude can’t see this yet. ', el('button', { className: 'link', type: 'button', onclick: () => { now(); updateScript('Then Claude can read your explanations and ask about follow-ups.', store.can.calendar); } }, 'Update the script'))];
}

const nameLine = (it, box) => el('div', { className: 'line' }, box, el('span', { className: 'emo', ariaHidden: 'true' }, emo(it)), el('input', { id: 'name', value: it.name, 'data-id': it.id, ariaLabel: 'Name', enterKeyHint: 'done', autocomplete: 'off', onkeydown: e => { if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); close(); } else if (e.key === 'Escape') { e.stopPropagation(); e.target.value = it.name; close(); } }, onblur: saveName }), el('button', { type: 'button', className: 'shut', title: 'Close', ariaLabel: 'Close', onclick: close }, icon('fold')));
const areaPick = (it, now) => el('select', { className: 'area-pick', ariaLabel: 'Category', onchange: e => { const a = e.target.value; e.target.blur(); if (a !== '+') return setArea(now(), a); e.target.value = it.area; newArea(n => setArea(now(), n)); } }, areas().map(a => el('option', { value: a, selected: a === it.area }, emo({ area: a }) + ' ' + a)), el('option', { value: '+' }, 'New category…'));
const setArea = (it, area) => change(it.id, { area, tag: area === 'Work' ? it.tag || '' : '' }, null) ?? render();
// The four steps as buttons, the highest first. A repeat stays in the week, so it has only two.
const ladder = (it, on, pick) => el('div', { className: 'ladder', role: 'group', ariaLabel: 'How important' }, STEPS.filter((s, i) => i > 1 || !series(it)).reverse().map(s => el('button', { type: 'button', className: 'act', 'data-step': s, ariaPressed: String(s === on), onclick: () => pick(s) }, s === 'must' ? 'Must' : STEP[s])));
// Everything in here only sets something. The task stays open until Done, or a tap outside it.
function editor(it) {
  const now = () => { saveName(); if (document.activeElement?.closest('.edit') && (document.activeElement.id !== 'name' || touch.matches)) document.activeElement.blur(); return store.items.get(it.id); };
  const waiting = it.state === 'waiting', sorting = !!ui.was && inDump(ui.was), next = sorting && nextOf(it), day = waiting ? it.check : it.day;
  // A tap on the chosen day takes it off again. A repeat keeps its day, and a follow-up always has one to check back on.
  const clears = d => day === d && !waiting && !series(it);
  const setDay = d => { const x = now(); if (clears(d)) plan(x, ''); else if (waiting) change(x.id, { check: d }, `Check back ${dayText(d)}: ${label(x)}`); else plan(x, d); };
  const r = el('div', { className: 'row edit' + (isMust(it) ? ' must' : ''), style: tint(it.area) }, nameLine(it, tick(it, () => r)),
    waiting && el('p', { className: 'small about' }, 'Follow-up. Check back on:'),
    el('div', { className: 'pick-days', role: 'group', ariaLabel: waiting ? 'Check back' : 'Day' }, daysFrom(today, 7).map(d => el('button', { className: 'day-pick', ariaPressed: String(day === d), title: clears(d) ? 'Tap again for any day' : '', onclick: () => setDay(d) }, el('span', {}, d === today ? 'Today' : dayName(d)), el('b', {}, String(+d.slice(8)))))),
    waiting && el('div', { className: 'picks' }, act('Do it this week', () => { const x = now(); change(x.id, { state: 'open', check: '', later: false, week: C.monday(today) }, `This week: ${label(x)}`); }),
      !isWork(it) && el('button', { className: 'act', ariaPressed: String(!it.nocheck), onclick: () => { const x = now(); if (x.nocheck) change(x.id, { nocheck: false }); else leaveAlone(x); } }, 'Claude checks it')),
    !waiting && ladder(it, isMust(it) || !(it.fresh || isAhead(it)) ? stepOf(it) : '', s => setStep(now(), s)),
    ...(waiting ? [howPart(it, now)].flat() : []),
    el('div', { className: 'picks set' }, !waiting && el('label', { className: 'when' }, 'Time', el('input', { id: 'when', type: 'time', value: it.time || '', 'data-id': it.id, onblur: () => { saveTime(); setTimeout(() => { if (ui.edit === it.id) render(); }, 250); } })), // later, so that the tap that left it still lands
      !waiting && el('label', { className: 'when' }, 'Takes', sizePick(it.size, n => { const x = now(); change(x.id, { size: n }, `Takes ${C.SIZE_LABEL[n]}: ${label(x)}`); })),
      !sorting && areaPick(it, now),
      !waiting && (series(it) ? act('Skip once', () => toPlan(now())) : !it.meeting && el('button', { className: 'act', title: 'Nothing to do, only to look at again', onclick: () => toFollow(now()) }, 'Follow-up'))),
    sorting && el('div', { className: 'picks cats', role: 'group', ariaLabel: 'Category' }, areas().map(a => el('button', { className: 'cat' + (a === it.area ? ' guess' : ''), ariaPressed: String(a === it.area), style: tint(a), onclick: () => setArea(now(), a) }, emo({ area: a }) + ' ' + a)), el('button', { className: 'cat', style: tint(''), onclick: () => { now(); newArea(n => setArea(now(), n)); } }, '+ New')),
    el('div', { className: 'picks foot' }, bin(it), el('span', { className: 'small' }, [day && !daysFrom(today, 7).includes(day) && dayText(day), repeats(it)].filter(Boolean).join(' · ')), act('More…', () => { now(); setEdit(); render(); edit(it.id); }),
      act(next ? 'Next' : 'Done', () => { const x = now(); if (next) { nextUp(x); render(); } else close(); }, 'main')));
  r.dataset.id = it.id; return r;
}
// A finished task can still be renamed, moved to another category or opened again.
function doneEditor(it) {
  const now = () => { saveName(); return store.items.get(it.id); };
  const r = el('div', { className: 'row edit done', style: tint(it.area) }, nameLine(it, untick(it)), el('div', { className: 'picks set' }, areaPick(it, now), it.doneAt && el('span', { className: 'small' }, `Done ${dayName(it.doneAt)} ${niceDate(it.doneAt)}`)),
    el('div', { className: 'picks foot' }, bin(it), el('span', { className: 'small' }), act('Open again', () => { const x = now(); setEdit(); reopen(x); }), act('Done', close, 'main')));
  r.dataset.id = it.id; return r;
}
document.addEventListener('click', e => { if (ui.edit && $('name') && !dlg.open && !e.composedPath().some(n => n.classList?.contains('edit') || n.id === 'add' || n.id === 'toast' || n.id === 'dlg' || n.classList?.contains('name'))) close(); });
const act = (text, fn, cls = '') => el('button', { className: 'act ' + cls, type: 'button', onclick: fn }, text);
function foldList(key, items, max, make) {
  const open = ui.open[key] || items.length <= max + 1, out = (open ? items : items.slice(0, max)).map(make);
  const late = open ? 0 : items.slice(max).filter(carriedText).length; // nothing carried over hides without a word
  if (items.length > max + 1) out.push(el('button', { className: 'fold', onclick: () => { ui.open[key] = !open; render(); } }, open ? 'Show less' : `+ ${items.length - max} more${late ? `, ${late} carried over` : ''}`));
  return out;
}

// --- the week ---
const anyMax = () => Math.max(innerWidth >= 1000 ? 6 : 5, anyDay().filter(x => x.must).length); // every must is always in sight
function byArea(l, make) {
  const groups = areas().map(a => [a, l.filter(x => !x.must && x.area === a)]).filter(([, xs]) => xs.length);
  return [...l.filter(x => x.must).map(make), ...groups.flatMap(([a, xs]) => [el('h3', { className: 'by' }, a, el('span', { className: 'n' }, ` ${xs.length}`)), ...xs.map(make)]), el('button', { className: 'fold', onclick: () => { ui.open.any = false; render(); } }, 'Show less')];
}
function week() {
  const wk = C.monday(today), wide = innerWidth >= 1000, waiting = dump(laid()), now = el('div', { className: 'now' });
  now.append(...start(), el('section', { className: 'dump' }, el('h2', {}, waiting.length ? 'To sort' : 'Nothing to sort', waiting.length > 0 && el('span', { className: 'n' }, String(waiting.length)),
    waiting.length > 1 && el('button', { className: 'fold', title: 'Move them all to Someday in Plan, each in the category it was given', onclick: () => { saveName(); setEdit(); const b = waiting.map(x => [x.id, store.set(x.id, down(x))]); toast(`Moved ${b.length} tasks to Someday`, () => b.forEach(([id, p]) => p && store.set(id, p))); render(); } }, 'All to Someday')),
    foldList('dump', waiting, wide ? 6 : 4, x => row(x, { meta: '' }))), ...suggestions());
  // Tasks for this week without a day come right after the ones to sort: in the panel on a wide screen, above the days on a phone.
  const any = anyDay(laid()), anyRow = x => row(x, { meta: x.day ? niceDate(x.day) : '' }), s = el('section', { className: 'day any' }, el('h2', {}, 'Any day', wide && any.length > 0 && el('span', { className: 'n' }, String(any.length)), plusHere('any', 'Any day', { any: true })), el('div', { className: 'tasks' }, quickRow('any'), grouped() ? byArea(any, anyRow) : foldList('any', any, anyMax(), anyRow), !any.length && el('p', { className: 'small' }, 'Tasks for this week without a day stand here. Move them up from Plan with ↑.'))); s.dataset.drop = 'any';
  const follow = followUps(wide); if (wide) now.append(s, follow);
  const day = d => {
    const l = onDay(d, laid()), done = doneOn(d), past = d < today;
    const list = el('div', { className: 'tasks' }, quickRow('day:' + d), [...l, ...eventsOn(d)].sort(timed).map(x => x.ev ? eventRow(x) : row(x, { cls: x.meeting && d === today && x.time < clock() ? 'gone' : '' })),
      past || done.length > 8 ? foldList('done:' + d, done, wide ? 4 : 3, x => doneRow(x)) : done.map(x => doneRow(x)));
    const s = el('section', { className: 'day' + (d === today ? ' today' : past ? ' past' : '') + (new Date(d + 'T12:00').getDay() % 6 ? '' : ' weekend') }, el('h2', {}, el('span', {}, d === today ? 'Today' : dayName(d)), el('b', {}, String(+d.slice(8))), !past && plusHere('day:' + d, d === today ? 'Today' : `${dayName(d)} ${+d.slice(8)}`, { day: d })), list);
    if (!past) s.dataset.drop = 'day:' + d; return s;
  };
  const next = daysFrom(C.addDays(wk, 7), 7), n = next.reduce((t, d) => t + onDay(d).length + eventsOn(d).length, 0), openNext = ui.open.next;
  // The days before today take one line, until they are asked for.
  const before = daysFrom(wk, 7).filter(d => d < today), finished = before.reduce((n, d) => n + doneOn(d).length, 0), openPast = !!ui.open.past;
  const past = finished > 0 && el('button', { className: 'fold past-days', ariaExpanded: String(openPast), onclick: () => { ui.open.past = !openPast; render(); } }, before.length > 1 ? `${dayName(before[0])} – ${dayName(before.at(-1))}` : dayName(before[0]), el('span', {}, `${finished} done`));
  return [now, el('div', { className: 'week' }, !wide && s, !wide && follow, past, openPast && before.map(day), daysFrom(today, 7 - before.length).map(day), el('button', { className: 'fold next', ariaExpanded: String(!!openNext), onclick: () => { ui.open.next = !openNext; render(); } }, openNext ? 'Hide next week' : 'Next week' + (n ? ` (${n})` : '')), openNext && next.map(day))];
}
// A suggestion says which task it is about, what is there now and what it would become. A category or a duration can be changed before it is accepted.
const picksFor = s => ({ ...s.set, ...ui.pick?.[s.id] });
const pickFor = (s, k, v) => { ui.pick = { ...ui.pick, [s.id]: { ...ui.pick?.[s.id], [k]: v } }; };
function changesOf(s) {
  const it = store.items.get(s.item), set = picksFor(s), out = [], add = (what, was, to) => out.push(el('div', { className: 'change' }, el('span', { className: 'what' }, what), was && el('span', { className: 'was' }, was), was && el('span', { className: 'to', role: 'img', ariaLabel: 'becomes' }, '→'), to)), b = t => el('b', {}, t);
  if (s.dup) add('Same task twice', '', el('span', {}, 'Delete this one, keep ', b(`“${store.items.get(s.dup)?.name}”`)));
  if (set.name) add('New name', '', b(set.name));
  if (set.area) add('Category', emo({ area: it.area, tag: it.tag }) + ' ' + it.area, el('select', { className: 'area-pick', ariaLabel: 'Category for ' + it.name, onchange: e => pickFor(s, 'area', e.target.value) }, [...new Set([...areas(), set.area])].map(a => el('option', { value: a, selected: a === set.area }, emo({ area: a }) + ' ' + a))));
  if (set.size) add('Takes', C.SIZE_LABEL[it.size || 30], sizePick(set.size, n => pickFor(s, 'size', n), { ariaLabel: 'How long it takes: ' + it.name }));
  if (set.must) add('Importance', STEP[stepOf(it)], b(STEP.must));
  if (set.day) add('Day', it.day ? dayText(it.day) : 'none', b(`${dayName(set.day)} ${niceDate(set.day)}${set.time ? ' at ' + set.time : ''}`));
  return out;
}
function suggestionLine(s) {
  const it = store.items.get(s.item);
  return el('div', { className: 'line' }, el('div', { className: 'about-task' }, el('div', { className: 'title' }, it ? label(it) : 'New task: ' + s.add.join(', ')), it && changesOf(s)),
    el('div', { className: 'answer' }, noteOf(s) || '', act(it ? 'Accept' : 'Add', () => accept([s])), act('No', () => { store.setSugg(s.id, 'dismissed'); render(); })));
}
// Claude no longer splits tasks. What is left of that in the sheet is put away, and so is what you already did yourself.
const stale = s => { const it = s.item && store.items.get(s.item); return s.state === 'new' && !!it && (!!s.add || !!s.set && Object.keys(s.set).every(k => (it[k] ?? '') === s.set[k])); };
const putAway = () => { if (store.loaded) [...store.sugg.values()].filter(stale).forEach(s => store.setSugg(s.id, 'dismissed')); };
function accept(list) {
  const backs = [];
  for (const s of list) {
    const it = store.items.get(s.item), wk = C.monday(today);
    if (it && s.set) { const allow = {}, set = picksFor(s); for (const k of ['name', 'size', 'must', 'area', 'check', 'day', 'time']) if (k in set) allow[k] = set[k]; if (allow.area && allow.area !== 'Work') allow.tag = ''; if (it.later && (allow.must || allow.day)) Object.assign(allow, { must: !!allow.must, later: false, pri: '', from: '', carried: 0, week: wk }); if (allow.day) Object.assign(allow, { later: false, fresh: false, week: C.monday(allow.day) }); const b = store.set(it.id, allow); if (b) backs.push(() => store.set(it.id, b)); }
    if (it && s.dup) { const b = store.set(it.id, { state: 'dropped', dupOf: s.dup }); if (b) backs.push(() => store.set(it.id, b)); }
    if (s.add && !it) {
      const made = s.add.map(t => { const o = parseOne(t); return store.add({ ...o, week: wk, fresh: !o.day && !o.later && !o.meeting && o.state === 'open', src: 'claude' }); });
      backs.push(() => made.forEach(m => store.set(m.id, { state: 'dropped' })));
    }
    store.setSugg(s.id, 'accepted'); backs.push(() => store.setSugg(s.id, 'new'));
  }
  toast(list.length > 1 ? `Accepted ${list.length}` : 'Accepted', () => backs.reverse().forEach(f => f())); render();
}
// News on a follow-up: it is over, there is something to do, or it goes on.
function settleNews(s, patch, text) {
  const b = store.set(s.item, patch); store.setSugg(s.id, 'accepted');
  toast(text, () => { if (b) store.set(s.item, b); store.setSugg(s.id, 'new'); }); render();
}
// Only what tidies the list, and new tasks found in your email. What Claude has to say about a follow-up stands with that follow-up.
function suggestions() {
  const out = [], s = [...store.sugg.values()].filter(x => { const it = store.items.get(x.item); return x.state === 'new' && !x.ask && !x.news && !stale(x) && (x.item ? it && it.state === 'open' && shown(it) : x.add && !(ui.hide && x.add.some(t => C.parse(String(t), today).area === 'Work'))); });
  if (s.length) {
    const open = ui.open.sugg, c = el('div', { className: 'card sugg' + (open ? ' open' : '') }, el('h2', {}, `${s.length} suggestion${s.length > 1 ? 's' : ''} from Claude`));
    if (open) c.append(...s.map(suggestionLine));
    c.append(el('div', { className: 'acts' }, open && s.length > 1 && act('Accept all', () => accept(s), 'main'), act(open ? 'Close' : 'Look', () => { ui.open.sugg = !open; render(); }))); out.push(c);
  }
  if (store.can.claude && !ui.asking.tidy) out.push(el('button', { className: 'fold ask', title: store.looked.tidy ? `Claude last looked ${atTime(store.looked.tidy)}` : '', onclick: () => askClaude('tidy') }, 'Ask Claude to tidy up now'));
  if (ui.asking.tidy) out.push(el('p', { className: 'small ask', role: 'status' }, 'Claude is looking at your list. This takes a minute or so.'));
  return out;
}
// Where a suggestion comes from. Only links to your own mail and calendar are made clickable.
function noteOf(s) {
  if (!s.note) return null; const url = s.note.match(/https:\/\/(?:mail|calendar)\.google\.com\/\S+/)?.[0], text = s.note.replace(/https?:\/\/\S+/g, '').trim();
  return el('small', {}, text, url && el('a', { href: url, target: '_blank', rel: 'noopener' }, url.startsWith('https://mail') ? 'Open the email' : 'Open the event'));
}
async function askClaude(job) {
  const had = new Set(store.sugg.keys()), was = store.looked[job]; ui.asking[job] = true; render();
  const stop = text => { ui.asking[job] = false; toast(text); render(); };
  try { await store.remote.ask(job); } catch (e) { return stop(e?.message && !/fetch|load/i.test(e.message) ? `That didn’t work: ${e.message}` : 'No connection. Try again later.'); }
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 10000)); if (!document.hidden) store.push(0);
    const fresh = [...store.sugg.values()].filter(s => !had.has(s.id) && s.state === 'new' && (job === 'follow') === !!(s.ask || s.news || s.add && !s.item)), sorts = fresh.some(s => !s.ask && !s.news); // both jobs can run at once, so each waits for its own answer
    if (!fresh.length && store.looked[job] === was) continue;
    if (sorts) ui.open.sugg = true; if (job === 'follow') ui.open.follow = true;
    return stop(job === 'follow' ? (fresh.length ? 'Claude checked and found something' : 'Claude checked. No news') : sorts ? 'Claude left suggestions' : 'Claude looked and has nothing to suggest');
  }
  stop('Nothing new from Claude so far');
}
// Tasks whose event was deleted in the calendar. Nothing is dropped without asking.
// One repeat at a time that keeps being missed.
function stuck() {
  const out = [], it = all().filter(inWeek).find(x => x.repeat && (x.missed || 0) >= C.patience(x));
  if (it) out.push(el('div', { className: 'card' }, el('h2', {}, label(it)), el('p', { className: 'small', style: 'margin:0' }, `Missed ${it.missed} times in a row. If you leave it, it pauses by itself.`), el('div', { className: 'acts' },
    act('Keep it', () => change(it.id, { missed: 0 }, 'Kept')), act('Less often', () => change(it.id, { repeat: { daily: 'weekly', weekly: 'monthly' }[it.repeat] || 'yearly', missed: 0 }, 'Now less often')),
    act('Someday', () => change(it.id, { later: true, must: false, pri: '', week: '', carried: 0, missed: 0 }, `Someday: ${label(it)}`)), act('Delete', () => drop(it)))));
  return out;
}

// --- first run ---
// Calendars are chosen, but the script no longer reaches them: what stands in the week is an old copy.
const calendarLost = () => store.loaded && !store.can.calendar && store.config.some(r => /^calendar /.test(r[0]) && r[1] && r[1] !== 'off');
const LOST = 'The script in your sheet has lost its calendar, most likely because step 2 was missing when it was last deployed. Until it is back, nothing new from your calendar arrives here.';
const connected = () => !!(store.read('url') && store.read('key'));
function start() {
  if (!connected()) return [el('div', { className: 'card' }, el('h2', {}, 'Connect your sheet'), el('p', { className: 'small', style: 'margin:0' }, 'Your tasks are kept in one Google Sheet of yours. Until then, everything stays on this device only.'), el('div', { className: 'acts' }, act('I have a code', connectSheet, 'main'), act('Set up a new sheet', setUp)))];
  if (!store.items.size) return [el('div', { className: 'card' }, el('h2', {}, store.loaded ? 'Your sheet is connected and empty' : store.status === 'waiting' ? 'The sheet didn’t answer' : 'Getting your tasks…'), store.status === 'waiting' && el('p', { className: 'small', style: 'margin:0' }, store.error || 'Trying again.'), el('div', { className: 'acts' }, !store.loaded && act('Connect again', connectSheet)))];
  if (calendarLost()) return [el('div', { className: 'card' }, el('h2', {}, 'Your calendar has stopped'), el('p', { className: 'small', style: 'margin:0' }, 'New and deleted events don’t arrive, and there are no reminders. The script in your sheet needs its calendar settings again.'), el('div', { className: 'acts' }, act('Fix it', () => updateScript(LOST), 'main')))];
  if (store.calendarFails >= 3) return [el('div', { className: 'card' }, el('h2', {}, 'Your calendar doesn’t answer'), el('p', { className: 'small', style: 'margin:0' }, 'What you see from it may be out of date. The app keeps trying.'), el('div', { className: 'acts' }, act('See why', calendarSettings)))];
  if (store.can.calendar && !store.config.some(r => /^calendar /.test(r[0]))) return [el('div', { className: 'card' }, el('h2', {}, 'Show your meetings here'), el('p', { className: 'small', style: 'margin:0' }, 'Pick which calendars belong in your week.'), el('div', { className: 'acts' }, act('Choose calendars', calendarSettings, 'main')))];
  return [];
}
function setUp() {
  const copy = act('Copy the script', async e => { try { await navigator.clipboard.writeText(await (await fetch('Code.gs.txt')).text()); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Copy was blocked'; } });
  const step = (...k) => el('li', {}, ...k), b = t => el('b', {}, t);
  show(el('h2', {}, 'Set up a new sheet'), el('p', { className: 'small' }, 'Do this once, on a computer.'), el('ol', { className: 'steps' },
    step('Open a ', el('a', { href: 'https://sheets.new', target: '_blank', rel: 'noopener' }, 'new Google Sheet'), ' and name it.'),
    step('Choose ', b('Extensions'), ', then ', b('Apps Script'), '. Delete what is there and paste the script. Save.', el('div', { className: 'acts' }, copy)),
    step('Pick ', b('setup'), ' next to Debug and press ', b('Run'), '. Google asks for access to this one sheet. It also warns that the app isn’t verified, because the script is your own: choose ', b('Advanced'), ' to go on.'),
    step('Choose ', b('Deploy'), ', ', b('New deployment'), ', type ', b('Web app'), '. Execute as ', b('Me'), ', access ', b('Anyone'), '. The script answers only to the secret code.'),
    step('Copy the web app address into the ', b('Connect'), ' tab of your sheet. Your code appears below it.')),
    el('div', { className: 'acts' }, act('Close', () => dlg.close()), act('I have the code', connectSheet, 'main')));
}

// --- planning: every category, to choose what to do this week ---
function planning() {
  const f = el('input', { id: 'find', type: 'search', placeholder: 'Search, including finished tasks', value: ui.find, ariaLabel: 'Search', oninput: e => { ui.find = e.target.value; body(); } }), box = el('div'), wk = C.monday(today);
  const choose = x => row(x, { sub: x.paused && x.later ? 'paused' : '', meta: x.state === 'waiting' ? checkText(x) || 'follow-up' : x.day ? (isAhead(x) ? niceDate(x.day) : dayText(x.day)) : '' });
  function body() {
    const q = ui.find.toLowerCase().trim(), top = picked(laid()); box.className = q ? 'history' : '';
    if (q) {
      const hit = all().filter(x => shown(x) && x.state !== 'dropped' && x.state !== 'area' && [x.name, x.text, x.project, x.area].join(' ').toLowerCase().includes(q)).sort((a, b) => (a.state === 'done') - (b.state === 'done') || byOrder(a, b));
      box.replaceChildren(el('p', { className: 'small' }, `${hit.length} found`), ...hit.slice(0, 80).map(x => x.state === 'done' ? doneRow(x) : choose(x)));
      return;
    }
    const g = el('div', { className: 'areas' }), rank = x => (x.later ? 0 : 2);
    for (const a of areas()) {
      const l = laid().filter(x => x.area === a && shown(x) && x.state === 'open' && !x.meeting && !inDump(x)).sort((p, q) => rank(p) - rank(q) || byOrder(p, q)), mine = ownArea(a); if (!l.length && !(mine && shown(mine))) continue;
      const key = 'area:' + a, isOpen = ui.open[key] ?? innerWidth >= 1000, up = l.filter(x => top.has(x.id)).sort((p, q) => !!q.must - !!p.must || (p.day || '9').localeCompare(q.day || '9') || byOrder(p, q)), n = up.length, must = up.filter(isMust), rest = l.filter(x => !top.has(x.id)), on = s => rest.filter(x => x.later && stepOf(x) === s), low = on('buried'), mid = on('someday'), ahead = rest.filter(x => !x.later).sort((p, q) => p.day.localeCompare(q.day));
      g.append(el('div', { className: 'area', style: tint(a) }, el('h2', {}, el('button', { className: 'toggle', 'data-key': key, ariaExpanded: String(isOpen), onclick: () => { ui.open[key] = !isOpen; body(); box.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true }); } }, el('span', { className: 'emo', ariaHidden: 'true' }, emo({ area: a })), a, el('span', { className: 'n' }, n ? `${n} of ${l.length} this week` : l.length ? String(l.length) : 'empty')), plusHere('area:' + a, a, { area: a })), quickRow('area:' + a),
        isOpen && up.length > 0 && el('div', { className: 'first' }, must.length > 0 && [el('h3', {}, 'Must'), must.map(x => choose(x))].flat(), up.length > must.length && [el('h3', {}, 'This week'), up.filter(x => !isMust(x)).map(x => choose(x))].flat()),
        isOpen && ahead.length > 0 && el('div', { className: 'project' }, el('h3', {}, 'On a later day'), foldList('c:' + a, ahead, 3, x => choose(x))), isOpen && mid.length > 0 && el('h3', { className: 'by' }, 'Someday'), isOpen && foldList('a:' + a, mid, 8, x => choose(x)),
        isOpen && low.length > 0 && el('div', { className: 'buried' }, el('h3', {}, 'Buried'), foldList('b:' + a, low, 3, x => choose(x))), isOpen && el('button', { className: 'fold rename', onclick: () => editArea(a) }, 'Edit category'), isOpen && !l.length && el('button', { className: 'fold rename', onclick: () => removeArea(a) }, 'Remove category')));
    }
    box.replaceChildren(...stuck(), g, el('button', { className: 'fold new-area', onclick: () => newArea(n => { ui.open['area:' + n] = true; render(); box.querySelector(`[data-key="${CSS.escape('area:' + n)}"]`)?.scrollIntoView({ block: 'center' }); }) }, '+ New category'));
  }
  ui.body = body; body(); return [f, box];
}

// --- done: everything finished, newest first ---
// How much of this week is finished. What is left is what Plan calls Must and This week; a meeting counts once it is ticked.
function summary(l) {
  const wk = C.monday(today), top = picked(), sums = new Map(areas().map(a => [a, { a, done: 0, all: 0 }])), put = (x, done) => { const s = sums.get(x.area) || sums.get('Other'); s.all++; s.done += done; };
  l.forEach(x => x.doneAt && C.monday(x.doneAt) === wk && put(x, 1)); all().forEach(x => top.has(x.id) && !x.meeting && put(x, 0));
  const list = [...sums.values()].filter(s => s.all), done = list.reduce((n, s) => n + s.done, 0), total = list.reduce((n, s) => n + s.all, 0); if (!total) return null;
  const face = s => [el('span', { className: 'emo', ariaHidden: 'true' }, emo({ area: s.a })), el('span', { className: 'label' }, s.a)], count = s => el('span', { className: 'n' }, `${s.done} of ${s.all}`);
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), round = 2 * Math.PI * 60, gap = 2.5; svg.setAttribute('viewBox', '0 0 134 134'); svg.setAttribute('aria-hidden', 'true'); let at = 0;
  const arc = (n, cls, style) => { if (!n) return; const c = document.createElementNS(NS, 'circle'), len = n / total * round; for (const [k, v] of [['cx', 67], ['cy', 67], ['r', 60], ['class', cls], ['stroke-dasharray', `${Math.max(1, len - (n < total ? gap : 0))} ${round}`], ['stroke-dashoffset', -at]]) c.setAttribute(k, v); c.style = style; svg.append(c); at += len; };
  list.forEach(s => arc(s.done, 'hue', tint(s.a))); arc(total - done, 'rest', '');
  return el('section', { className: 'summary with-ring' }, el('div', { className: 'ring chart' }, svg, el('b', {}, String(done)), el('small', {}, `of ${total} done`)), el('div', { className: 'shares' }, list.map(s => el('div', { className: 'share hue', style: tint(s.a) }, el('i', { className: 'dot' }), face(s), count(s)))));
}
function history() {
  const by = new Map(), l = all().filter(x => x.state === 'done' && !x.split && shown(x));
  for (const x of l) { const k = x.doneAt ? C.monday(x.doneAt) : ''; (by.get(k) || by.set(k, []).get(k)).push(x); }
  const weeks = [...by].sort((a, b) => b[0].localeCompare(a[0])), max = ui.open.older ? 999 : 8, wk = C.monday(today), most = Math.max(...[...by.values()].map(x => x.length));
  // A thin line per week, as long as the week was full, in the colours of its categories.
  const strip = items => el('div', { className: 'strip', ariaHidden: 'true' }, areas().map(a => [a, items.filter(x => x.area === a).length]).filter(([, n]) => n).map(([a, n]) => el('i', { className: 'hue', title: `${a} ${n}`, style: `${tint(a)};width:${n / most * 100}%` })));
  const name = k => (!k ? 'No date' : k === wk ? 'This week' : k === C.addDays(wk, -7) ? 'Last week' : `${niceDate(k)} – ${niceDate(C.addDays(k, 6))}${k.slice(0, 4) !== today.slice(0, 4) ? ' ' + k.slice(0, 4) : ''}`);
  const out = weeks.slice(0, max).map(([k, items]) => el('section', { className: 'past-week' }, el('h2', {}, name(k), el('span', { className: 'n' }, String(items.length))), strip(items),
    items.sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '') || byOrder(b, a)).map((x, i) => { const d = x.doneAt; return doneRow(x, d && (!i || items[i - 1].doneAt !== d) ? `${dayName(d)} ${+d.slice(8)}` : ''); })));
  if (weeks.length > max) out.push(el('button', { className: 'fold', onclick: () => { ui.open.older = true; render(); } }, 'Show older'));
  if (!l.length) out.push(el('p', { className: 'small' }, 'Tasks you finish will show up here.'));
  // Deleted tasks can be put back for a month.
  const when = x => x.t?.state || 0, gone = all().filter(x => x.state === 'dropped' && x.src !== 'undone' && !x.cal && shown(x) && when(x) > Date.now() - 2592e6).sort((a, b) => when(b) - when(a)), openGone = ui.open.gone;
  if (gone.length) out.push(el('section', { className: 'deleted' }, el('button', { className: 'fold', ariaExpanded: String(!!openGone), onclick: () => { ui.open.gone = !openGone; render(); } }, openGone ? 'Hide deleted' : `Deleted (${gone.length})`),
    openGone && gone.map(x => el('div', { className: 'row' }, el('span', { className: 'name' }, named(x)), act('Put back', () => restore(x))))));
  return [el('div', { className: 'history' }, summary(l), out)];
}

// --- dialogs ---
const show = (...kids) => { dlg.replaceChildren(...kids.flat().filter(Boolean)); if (!dlg.open) dlg.showModal(); };
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
dlg.addEventListener('cancel', () => { dlg.commit = null; }); // Escape leaves without saving; a tap outside saves, with an undo
dlg.addEventListener('close', () => { if (dlg.commit) { const f = dlg.commit; dlg.commit = null; f(); } });
// What the opened task has no room for: a day further away and repeats. Nothing is saved before Save.
function edit(id) {
  const it = store.items.get(id); if (!it) return; dlg.commit = null;
  const waiting = it.state === 'waiting', had = (waiting ? it.check : it.day) || '', day = el('input', { type: 'date', value: had, id: 'e-day' });
  const was = it.repeat ? it.repeat + (it.every > 1 ? ':' + it.every : '') : '', kinds = [['', 'never'], ['daily', 'every day'], ['weekly', 'every week'], ['weekly:2', 'every 2 weeks'], ['monthly', 'every month'], ['yearly', 'every year']];
  if (!kinds.some(([v]) => v === was)) kinds.push([was, repeats(it)]);
  const rep = el('select', { id: 'e-rep' }, kinds.map(([v, t]) => el('option', { value: v, selected: v === was }, t)));
  const commit = dlg.commit = () => {
    const [repeat, every] = rep.value.split(':'), p = { repeat }, d = day.value;
    if (+(every || 1) !== (it.every || 1)) p.every = +(every || 1);
    // A new day for a repeat moves this one time, as it does everywhere else.
    if (series(it) && repeat === it.repeat && !('every' in p) && d && d !== had) {
      const b = store.set(id, p); plan(store.items.get(id), d); const back = undo; if (b) undo = () => { back?.(); store.set(id, b); }; return;
    }
    if (waiting) p.check = d || C.addDays(today, 7);
    else if (d !== had) Object.assign(p, { day: d, fresh: false, week: C.monday(d || today) }, d ? {} : { time: '' }, it.later ? { later: false, pri: '' } : {}, it.later || d > today ? { from: '', carried: 0 } : {});
    const before = store.set(id, p); if (before) toast('Saved', () => store.set(id, before)); render();
  };
  show(el('h2', {}, label(it)), it.text !== it.name && el('p', { className: 'small' }, 'You typed: ' + it.text),
    el('div', { className: 'two' }, el('div', {}, el('label', { htmlFor: 'e-day' }, waiting ? 'Check back' : 'Day'), day), el('div', {}, el('label', { htmlFor: 'e-rep' }, 'Repeats'), rep)),
    el('div', { className: 'acts end' }, act('Cancel', () => { dlg.commit = null; dlg.close(); }), act('Save', () => dlg.close(), 'main')));
  dlg.querySelector('.main')?.focus();
}
// The name and the emoji of a category. An emoji typed before the name moves to its own box, and `save` gets both.
const FACE = '\\p{Extended_Pictographic}[\\uFE0F\\p{Emoji_Modifier}]?[\\u{E0020}-\\u{E007F}]*', SIGN = `(?:\\p{Regional_Indicator}{2}|[0-9#*]\\uFE0F?\\u20E3|${FACE}(?:\\u200D${FACE})*)`;
const IDEAS = ['🧹', '🌱', '🎞️', '📷', '✏️', '💻', '📚', '🎨', '🐶', '👥', '🚗', '✈️', '🍳', '🏃', '🎁', '💡'];
function areaForm(title, a, note, button, save) {
  const now = a ? emo({ area: a }) : '🏷️', one = new RegExp(SIGN, 'gu'), first = new RegExp(`^\\s*(${SIGN})\\s*`, 'u');
  const face = el('input', { id: 'n-emoji', value: now, ariaLabel: 'Emoji', autocomplete: 'off', onfocus: () => face.select() }), n = el('input', { id: 'n-name', value: a, disabled: a === 'Work', maxLength: 40, placeholder: 'e.g. Garden', ariaLabel: 'Name of the category', autocomplete: 'off', enterKeyHint: 'done' });
  const lift = () => { const m = n.value.match(first); if (m) { face.value = m[1]; n.value = n.value.slice(m[0].length); } }; // “🌱 Garden”
  const done = () => { lift(); const v = n.value.trim().replace(/\s+/g, ' '); if (!v) return n.focus(); const e = face.value.match(one)?.at(-1) || now; dlg.close(); save(v, e, e !== now); };
  face.oninput = e => { if (!e.isComposing) face.value = face.value.match(one)?.at(-1) || ''; }; // the newest one replaces the old
  n.oninput = e => { if (!e.isComposing) lift(); };
  face.onkeydown = n.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); done(); } };
  show(el('h2', {}, title), el('div', { className: 'area-form' }, face, n), el('div', { className: 'ideas', role: 'group', ariaLabel: 'Emoji' }, IDEAS.map(i => el('button', { type: 'button', ariaLabel: 'Use ' + i, onclick: () => { face.value = i; } }, i))),
    note && el('p', { className: 'small' }, note), el('div', { className: 'acts end' }, act('Cancel', () => dlg.close()), act(button, done, 'main')));
  if (a !== 'Work' && (!a || !touch.matches)) n.focus(); else dlg.querySelector('.main').focus();
}
// Every change made to a category together, so that one Undo takes it all back.
const putAll = (l, patch) => l.map(x => [x.id, store.set(x.id, typeof patch === 'function' ? patch(x) : patch)]).filter(([, b]) => b);
const takeBack = b => b.reverse().forEach(([id, p]) => store.set(id, p));
const markers = a => all().filter(x => x.state === 'area' && x.area === a);
const areaLike = v => areas().find(x => x.toLowerCase() === v.toLowerCase()); // one you already have is used as it is
function setSign(a, emoji) {
  if (ownArea(a)) return putAll(markers(a), { emoji });
  return [[store.add({ name: a, text: a, area: a, tag: '', state: 'area', src: 'area', emoji }).id, { state: 'dropped', src: 'undone' }]];
}
function newArea(then) {
  areaForm('New category', '', '', 'Add', (v, e, chosen) => {
    const a = areaLike(v) || v, b = chosen || !ownArea(a) ? setSign(a, chosen ? e : signs.get(a) || '') : [];
    readSigns(); if (b.length) toast(`Added ${emo({ area: a })} ${a}`, () => takeBack(b)); then(a);
  });
}
function removeArea(a) {
  const b = all().filter(x => x.state === 'area' && x.area === a).map(x => [x.id, store.set(x.id, { state: 'dropped', src: 'undone' })]);
  toast(`Removed ${a}`, () => b.forEach(([id, p]) => store.set(id, p))); render();
}
function editArea(a) {
  areaForm('Edit category', a, a === 'Work' ? 'Work projects keep their own signs.' : 'Use the name of another category to merge the two.', 'Save', (v, e, chosen) => {
    const other = v !== a && areaLike(v) !== a && areaLike(v), to = other || v, b = [];
    if (to !== a) {
      if (other) b.push(...putAll(markers(a), { state: 'dropped', src: 'undone' })); // the other one keeps its emoji, unless a new one was chosen
      b.push(...putAll(all().filter(x => x.area === a), x => (x.state === 'area' ? { area: to, name: to, text: to } : { area: to })));
      ui.open['area:' + to] = ui.open['area:' + a] ?? innerWidth >= 1000;
    }
    if (chosen || (to !== a && !other && EMOJI[a])) b.push(...setSign(to, e));
    readSigns(); if (b.length) toast(to !== a ? `${a} is now ${emo({ area: to })} ${to}` : `Saved ${emo({ area: a })} ${a}`, () => takeBack(b)); render();
  });
}
const themePick = () => { const now = Theme.get(), box = el('div', { className: 'ladder', role: 'group', ariaLabel: 'Theme' }, [['', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']].map(([t, name]) => el('button', { type: 'button', className: 'act', ariaPressed: String(t === now), onclick: e => { Theme.set(t); for (const b of box.children) b.ariaPressed = String(b === e.currentTarget); } }, name))); return box; };
function more() {
  const st = store.error === 'wrong key' ? 'The sheet refused the code. Connect it again.' : { synced: 'Your sheet is up to date.', waiting: `Offline. ${store.dirty.size} ${store.dirty.size === 1 ? 'change' : 'changes'} will be sent later.`, local: 'Saved on this device only.' }[store.status], hidden = hiddenMeetings().length;
  show(el('h2', {}, 'Settings'), themePick(), el('p', { className: 'small' }, st),
    el('div', { className: 'acts' }, act('Calendar', calendarSettings), hidden > 0 && act(`Hidden meetings (${hidden})`, showHidden), act('Claude', () => claudeSettings()), act('Connect sheet', connectSheet)), el('div', { className: 'acts end' }, act('Close', () => dlg.close())));
}
// --- calendar and Claude ---
const copyFile = (text, file) => act(text, async e => { try { await navigator.clipboard.writeText(await (await fetch(file)).text()); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Copy was blocked'; } });
// `code` is true when only the script itself is new, and Google's permissions stay as they are.
function updateScript(why, code) {
  const step = (...k) => el('li', {}, ...k), b = t => el('b', {}, t);
  show(el('h2', {}, 'Update the script in your sheet'), el('p', { className: 'small' }, why + ' Do this on a computer. Your tasks and choices stay as they are.'), el('ol', { className: 'steps' },
    step('In your sheet, choose ', b('Extensions'), ', then ', b('Apps Script'), '. Replace everything in ', b('Code.gs'), ' with the new script.', el('div', { className: 'acts' }, copyFile('Copy the script', 'Code.gs.txt'))),
    !code && step('Open ', b('Project Settings'), ' (the gear) and tick ', b('Show "appsscript.json"'), '. Back in the editor, open that file, replace everything in it and save. ', b('Calendar'), ' then stands under ', b('Services'), ' on the left.', el('div', { className: 'acts' }, copyFile('Copy the settings', 'appsscript.json.txt'))),
    code && step('Check that ', b('Calendar'), ' stands under ', b('Services'), ' on the left. If not, open ', b('appsscript.json'), ', replace everything in it and save, or your meetings stop.', el('div', { className: 'acts' }, copyFile('Copy the settings', 'appsscript.json.txt'))),
    !code && step('Pick ', b('setup'), ' and press ', b('Run'), '. Google asks to see your calendars and their events, and to manage only calendars this script makes. Tick every box there, because Google leaves them empty.'),
    step('Choose ', b('Deploy'), ', ', b('Manage deployments'), ', the pencil, version ', b('New version'), ', then ', b('Deploy'), '. The address and your code stay the same.')),
    el('div', { className: 'acts end' }, act('Close', () => dlg.close(), 'main')));
}
async function calendarSettings() {
  if (!store.remote?.calendars) return connectSheet();
  if (calendarLost()) return updateScript(LOST);
  if (!store.can.calendar) return updateScript('Then the app can show your meetings and remind you on your phone.');
  const box = el('div', {}, el('p', { className: 'small' }, 'Asking Google…')), at = store.setting('morning') || '08:00', on = el('input', { type: 'checkbox', id: 'c-on', checked: at !== 'off' }), time = el('input', { type: 'time', id: 'c-time', value: at === 'off' ? '08:00' : at });
  let picks = []; const save = act('Save', () => {
    dlg.close(); for (const [id, s] of picks) if ((store.setting('calendar ' + id) || '') !== s.value) store.setSetting('calendar ' + id, s.value);
    const m = on.checked && time.value ? time.value : 'off'; if (m !== at) store.setSetting('morning', m); toast('Saved. Your calendar follows in a moment'); render();
  }, 'main');
  show(el('h2', {}, 'Calendar'), el('p', { className: 'small' }, 'Pick the calendars to show in your week, and what they are for. The app only reads them.'), box,
    el('label', { className: 'check', htmlFor: 'c-on' }, on, 'Remind me every morning to open my list, at'), time,
    el('p', { className: 'small' }, 'Tasks with a time, and yearly ones, go into their own calendar called “Oslyk tasks”. Google Calendar on your phone then reminds you. Work tasks only say “Work task” there.'), store.calendarError && el('p', { className: 'small' }, 'Last try: ' + store.calendarError), el('div', { className: 'acts end' }, act('Cancel', () => dlg.close()), save));
  try {
    const list = await store.remote.calendars();
    picks = list.map(c => { const now = store.setting('calendar ' + c.id) || Object.keys(C.TAGS).find(t => c.name.includes(C.TAGS[t])) || 'off'; return [c.id, el('select', { ariaLabel: c.name }, [['off', 'Don’t show'], ...Object.entries(C.TAGS).map(([k, v]) => [k, v + ' Work']), ...areas().map(a => [a, emo({ area: a }) + ' ' + a])].map(([v, t]) => el('option', { value: v, selected: v === now }, t))), c.name]; });
    box.replaceChildren(...picks.map(([, s, n]) => el('label', { className: 'cal' }, el('span', {}, n), s)));
  } catch (e) {
    // Google's own message comes in the language of the account, so look for the permission it names.
    if (/googleapis\.com\/auth\/|#authorization/.test(e?.message)) return updateScript('Google hasn’t given the script every calendar permission yet. If the script and settings are already the newest, only step 3 is needed.');
    box.replaceChildren(el('p', { className: 'small' }, 'No answer from Google. Check the connection and try again.')); }
}
const JOBS = { tidy: ['Tidying up', 'claude', 'the one that tidies your list', 'The button is under “To sort”'], follow: ['Follow-ups', 'follow', 'the one that checks your follow-ups', 'The button is under Follow-ups'] };
function claudeSettings(job = 'tidy') {
  if (!store.remote?.connectClaude) return connectSheet();
  const [, can, which, where] = JOBS[job];
  if (!(can in store.can)) return updateScript('Then you can start Claude from here.');
  const url = el('input', { id: 'k-url', autocomplete: 'off', placeholder: 'https://api.anthropic.com/…/fire' }), token = el('input', { id: 'k-token', type: 'password', autocomplete: 'off', placeholder: 'sk-ant-…' }), msg = el('p', { className: 'small', role: 'status' }), step = (...k) => el('li', {}, ...k), b = t => el('b', {}, t);
  show(el('h2', {}, 'Start Claude from the app'), el('div', { className: 'ladder', role: 'group', ariaLabel: 'Which job' }, Object.entries(JOBS).map(([k, [name]]) => el('button', { type: 'button', className: 'act', ariaPressed: String(k === job), onclick: () => claudeSettings(k) }, name))), store.can[can] && el('p', { className: 'small' }, 'Connected. Fill this in again only to use a new token.'), el('ol', { className: 'steps' },
    step('Open your ', el('a', { href: 'https://claude.ai/code/routines', target: '_blank', rel: 'noopener' }, 'scheduled tasks'), ', open ' + which + ', and choose ', b('Edit'), '.'), step('Add a trigger of the kind ', b('API'), ', and generate a token.'), step('Paste both here. The token can only start this one task, and it is kept in your sheet’s script.')),
    el('label', { htmlFor: 'k-url' }, 'Address'), url, el('label', { htmlFor: 'k-token' }, 'Token'), token, msg, el('div', { className: 'acts end' }, act('Close', () => dlg.close()), act('Connect', async () => {
      msg.textContent = 'Connecting…'; try { await store.remote.connectClaude(url.value.trim(), token.value.trim(), job); } catch (e) { msg.textContent = /Claude/.test(e?.message) ? 'That doesn’t look like the address and token of a scheduled task.' : 'No answer from the sheet. Try again.'; return; }
      dlg.close(); toast('Connected. ' + where); render(); }, 'main')));
}
function connectSheet() {
  const k = el('input', { type: 'password', autocomplete: 'off', id: 's-key', placeholder: 'Paste the code' }), msg = el('p', { className: 'small', role: 'status' });
  show(el('h2', {}, 'Connect your sheet'), el('p', { className: 'small' }, 'Copy the code from the Connect tab of your sheet. Do this once on each device, inside the app on your home screen.'), k, msg, el('div', { className: 'acts' }, act('Connect', async () => {
    const m = k.value.trim().match(/^(https:\/\/script\.google\.com\/\S+\/exec)#(\S{20,})$/); if (!m) { msg.textContent = 'That doesn’t look like the whole code. It starts with https://script.google.com.'; return; }
    msg.textContent = 'Connecting…'; const old = store.remote, r = sheetRemote(store, m[1], m[2]); store.cursor = 0;
    try { await r.sync([]); } catch (e) { store.remote = old; msg.textContent = e.message === 'wrong key' ? 'The sheet refused this code.' : 'No answer from the sheet. Check the connection and that the script is deployed for Anyone.'; return; }
    store.write('url', m[1]); store.write('key', m[2]); store.setStatus('synced'); all().forEach(x => store.dirty.add(x.id)); store.connect(r); dlg.close(); toast('Connected'); render();
  }, 'main')));
}

// --- dragging: at once with a mouse, after a short press with a finger ---
let drag = null;
const dropAt = (x, y) => document.elementFromPoint(x, y)?.closest('[data-drop]');
main.addEventListener('pointerdown', e => {
  const r = e.target.closest('.row[data-id]'); if (!r || ui.screen !== 'week' || e.button || e.target.closest('.tick, .act, .bin, .rank, .edit')) return;
  const it = store.items.get(r.dataset.id); if (!it || it.state !== 'open') return;
  drag = { it, r, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' };
  if (drag.touch) drag.timer = setTimeout(() => lift(), 280);
});
function lift() { if (!drag) return; drag.on = true; drag.ghost = el('div', { className: 'ghost' }, label(drag.it)); document.body.append(drag.ghost); drag.r.classList.add('lifted');
  if (innerWidth < 1000) document.body.append(drag.bar = el('div', { className: 'bar' }, [0, 1, 2, 3, 4, 5, 6].map(i => C.addDays(C.monday(today), i)).filter(d => d >= today).map(d => el('div', { 'data-drop': 'day:' + d }, el('span', {}, dayName(d)), el('b', {}, String(+d.slice(8))))), el('div', { 'data-drop': 'any' }, el('span', {}, 'Any'), el('b', {}, 'day'))));
  document.body.classList.add('dragging'); drag.scroll = setInterval(() => { const y = drag.y, n = document.querySelector('.now'), by = n && innerWidth >= 1000 && drag.x < n.offsetWidth ? n : window; if (y < 58) by.scrollBy(0, -14); else if (y > innerHeight - 130 && !drag.bar?.contains(drag.zone)) by.scrollBy(0, 14); }, 16); move(drag.x, drag.y); navigator.vibrate?.(8); }
function move(x, y) {
  drag.x = x; drag.y = y; drag.ghost.style.left = x + 'px'; drag.ghost.style.top = y + 'px';
  const z = dropAt(x, y); if (z !== drag.zone) { drag.zone?.classList.remove('over'); z?.classList.add('over'); drag.zone = z; }
  drag.spot = z ? spot(drag.it, z, y) : null; const s = drag.spot;
  z?.classList.toggle('over', !s); drag.line = drag.line || document.body.appendChild(el('div', { className: 'landing' }));
  drag.line.style.display = s ? 'block' : 'none'; if (s) Object.assign(drag.line.style, { left: s.left + 'px', width: s.width + 'px', top: s.y - 2 + 'px' });
}
// Where in the list the task would land. Tasks with a time keep their own order.
function spot(it, z, y) {
  const d = z.dataset.drop.slice(4), day = z.dataset.drop.startsWith('day:'), l = (day ? onDay(d) : anyDay()).filter(x => x.id !== it.id && !x.time), near = among({ ...it, day: day ? d : '', must: isMust(it) }, l), rows = [...z.querySelectorAll('.row[data-id]')].filter(r => near.some(x => x.id === r.dataset.id));
  if (!rows.length || it.time) return null;
  const box = rows.map(r => r.getBoundingClientRect()), below = box.findIndex(b => y < b.top + b.height / 2), b = below < 0 ? box[box.length - 1] : box[below], i = l.findIndex(x => x.id === rows[below < 0 ? rows.length - 1 : below].dataset.id) + (below < 0 ? 1 : 0);
  return { order: between(l, i), must: day ? isMust(it) : mustAt({ must: isMust(it) }, l, i), left: b.left, width: b.width, y: below < 0 ? b.bottom : b.top };
}
// A sideways swipe finishes a task (right) or deletes it (left).
function swipe(x) { const d = drag; d.swipe = true; clearTimeout(d.timer); d.dx = x - d.x0; d.r.classList.add('swipe'); d.r.classList.toggle('left', d.dx < 0); d.r.classList.toggle('far', Math.abs(d.dx) > 88); d.r.style.setProperty('--dx', d.dx + 'px'); }
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return; const far = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7;
  if (!drag.on) { if (drag.swipe) return swipe(e.clientX); if (!far) return; if (drag.touch) return Math.abs(e.clientX - drag.x0) > 1.5 * Math.abs(e.clientY - drag.y0) ? swipe(e.clientX) : endDrag(); lift(); }
  move(e.clientX, e.clientY);
});
addEventListener('touchmove', e => { if (drag?.on || drag?.swipe) e.preventDefault(); }, { passive: false });
function endDrag() { if (!drag) return; clearTimeout(drag.timer); clearInterval(drag.scroll); document.body.classList.remove('dragging'); drag.ghost?.remove(); drag.line?.remove(); drag.bar?.remove(); drag.r.classList.remove('lifted', 'swipe', 'left', 'far'); drag.zone?.classList.remove('over'); drag = null; }
addEventListener('pointercancel', endDrag);
addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; if (d.swipe) { hush(); endDrag(); if (Math.abs(d.dx) > 88) d.dx > 0 ? complete(d.r, () => finish(d.it)) : remove(d.it); return; }
  const on = d.on, z = d.zone, land = d.spot, moved = Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 5; endDrag(); if (!on) return;
  hush();
  if (!z || !moved) return; const where = z.dataset.drop, day = where === 'any' ? '' : where.slice(4);
  plan(d.it, day, land ? { order: land.order, must: land.must } : {});
});
const hush = () => { addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 50); };
const stop = e => { e.stopPropagation(); e.preventDefault(); };

// --- frame ---
function render() {
  if (drag?.on || drag?.swipe || ui.hold) return; clearTimeout(ui.settle);
  // Changes from other devices must not take away a name that is being typed.
  const typed = document.activeElement?.id === 'name' ? document.activeElement : null, caret = typed?.selectionStart; if (typed && ui.edit === typed.dataset.id && typed.value.trim() !== store.items.get(ui.edit)?.name) return;
  if (document.activeElement?.matches('#when, .area-pick, .how')) return; // nor close a picker, or an answer to Claude
  readSigns(); model = C.learn(all()); $('hide').title = $('hide').ariaLabel = ui.hide ? 'Show work' : 'Hide work'; $('hide').setAttribute('aria-pressed', ui.hide);
  for (const s of ['week', 'all', 'done']) $('tab-' + s).toggleAttribute('aria-current', ui.screen === s);
  $('title').textContent = ui.screen === 'week' ? 'This week' : ui.screen === 'all' ? 'Plan' : 'Done';
  if (document.activeElement?.id === 'find' && ui.screen === 'all') { ui.body(); if (ui.scroll) { ui.scroll = false; document.querySelector('.edit')?.scrollIntoView({ block: 'nearest' }); } return; } // the search box stays, so the keyboard does too
  const q = ui.quick?.input, typing = q && document.activeElement === q, at = typing && q.selectionStart;
  const y = scrollY, ny = document.querySelector('.now')?.scrollTop; main.replaceChildren(...(ui.screen === 'week' ? week() : ui.screen === 'all' ? planning() : history())); if (scrollY !== y) scrollTo(0, y); if (ny) { const n = document.querySelector('.now'); if (n) n.scrollTop = ny; }
  if (typing) { q.focus({ preventScroll: true }); q.setSelectionRange(at, at); }
  if (ui.scroll) { ui.scroll = false; document.querySelector('.edit')?.scrollIntoView({ block: 'nearest' }); }
  if (typed && typed.dataset.id === ui.edit) { const i = $('name'); i?.focus({ preventScroll: true }); i?.setSelectionRange(caret, caret); }
  Donkey.load(todo()); Donkey.look(true);
}
function newDay() {
  // Before week-12 a task could be prioritised without being in the week. Those move into Any day.
  for (const x of all()) if (x.pri === 'up' && x.state === 'open') store.set(x.id, { pri: '', ...(x.later ? { later: false, fresh: false, week: C.monday(C.iso(new Date())) } : {}) });
  today = C.iso(new Date()); if (!store.items.size) return;
  for (const it of all()) { const p = C.roll(it, today); if (p) store.set(it.id, p); }
}
const go = s => { ui.screen = s; saveName(); setEdit(); if (ui.quick) quickClose(); document.activeElement?.blur(); scrollTo(0, 0); render(); toToday(); };
// On a wide screen the week opens at today, with the days before it one scroll up.
function toToday() { const t = ui.screen === 'week' && innerWidth >= 1000 && document.querySelector('.today'), y = t ? t.getBoundingClientRect().top : 0; if (y > innerHeight * .45) scrollBy(0, y - 90); }
$('tab-week').onclick = () => go('week'); $('tab-all').onclick = () => go('all'); $('tab-done').onclick = () => go('done'); $('more').onclick = more;
$('hide').onclick = () => { ui.hide = !ui.hide; try { localStorage.setItem('tasks.hide', ui.hide ? '1' : '0'); } catch {} render(); };
addEventListener('keydown', e => {
  const special = e.altKey && !e.metaKey && /^\p{L}$/u.test(e.key) && e.key > '\x7f'; // ł, ż and the like, typed with Option or AltGr
  if (dlg.open || e.metaKey || ((e.ctrlKey || e.altKey) && !special)) { if ((e.metaKey || e.ctrlKey) && e.key === 'z' && undo && document.activeElement !== input) { e.preventDefault(); doUndo(); } return; }
  if (e.key === 'Escape') adding(false); else if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { if (e.key === '/') { e.preventDefault(); adding(true); } else if (/^[\p{L}\p{N}]$/u.test(e.key)) adding(true); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { store.flush(); return; } newDay(); calendarDeletes(); render(); });
matchMedia('(min-width:1000px)').addEventListener('change', () => render());
addEventListener('pagehide', () => store.flush());
setInterval(() => { if (C.iso(new Date()) !== today) { newDay(); render(); } }, 60000);

newDay(); render(); toToday();
{ const u = store.read('url'), k = store.read('key'); if (u && k) store.connect(sheetRemote(store, u, k)); if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker?.register('sw.js').catch(() => {}); }
let rolled = false; const oldChange = store.onChange; store.onChange = () => { if (store.loaded && !rolled) { rolled = true; newDay(); } calendarDeletes(); putAway(); oldChange(); };
}
