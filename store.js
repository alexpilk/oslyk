// Tasks live on this device first. Every change is saved here at once and sent to the other devices when it can be.
class Store {
  constructor(onChange) {
    this.onChange = onChange; this.items = new Map(); this.dirty = new Set(); this.sugg = new Map(); this.usage = {}; this.remote = null; this.status = 'local';
    this.device = this.read('device') || Math.random().toString(36).slice(2, 8); this.write('device', this.device);
    for (const it of this.read('items') || []) this.items.set(it.id, it);
    for (const s of this.read('sugg') || []) this.sugg.set(s.id, s);
    this.dirty = new Set(this.read('dirty') || []); this.usage = this.read('usage') || {}; this.cursor = this.read('cursor') || 0; this.events = this.read('events') || []; this.can = this.read('can') || {}; this.settings = this.read('settings') || []; this.config = this.read('config') || window.WEEK_CONFIG || []; Core.configure(this.config);
  }
  read(k) { try { return JSON.parse(localStorage.getItem('tasks.' + k)); } catch { return null; } }
  write(k, v) { try { localStorage.setItem('tasks.' + k, JSON.stringify(v)); return true; } catch { this.full = true; return false; } }
  save() {
    clearTimeout(this.saveT);
    this.saveT = setTimeout(() => this.flush(), 60);
  }
  flush() { clearTimeout(this.saveT); this.write('items', [...this.items.values()]); this.write('sugg', [...this.sugg.values()]); this.write('dirty', [...this.dirty, ...(this.inFlight || [])]); this.write('usage', this.usage); this.write('cursor', this.cursor); this.write('events', this.events); this.write('can', this.can); this.write('settings', this.settings); }
  add(o, own) {
    const now = Date.now(), id = own || now.toString(36) + Math.random().toString(36).slice(2, 7);
    const it = { ...o, id, created: now, t: {} };
    this.items.set(id, it); this.dirty.add(id); this.save(); this.push(); return it;
  }
  set(id, patch) {
    const a = this.items.get(id); if (!a) return null;
    const now = Date.now(), before = {}, o = { ...a, t: { ...a.t } };
    for (const k in patch) if (a[k] !== patch[k]) { before[k] = a[k] === undefined ? '' : a[k]; o[k] = patch[k]; o.t[k] = Math.max(now, (o.t[k] || 0) + 1, (a.created || 0) + 1); }
    if (!Object.keys(before).length) return null;
    this.items.set(id, o); this.dirty.add(id); this.save(); this.push(); return before;
  }
  take(list) { // versions arriving from elsewhere
    let changed = false;
    for (const r of list) {
      if (!r || !r.id) continue;
      const a = this.items.get(r.id), m = Core.merge(a, r);
      if (JSON.stringify(m) !== JSON.stringify(a)) { this.items.set(r.id, m); changed = true; }
    }
    if (changed) { this.save(); this.onChange(); }
  }
  setSugg(id, state) { const s = this.sugg.get(id); if (!s) return; this.sugg.set(id, { ...s, state }); this.save(); this.remote?.suggestion?.({ ...s, state }).catch(() => this.setStatus('waiting')); }
  // A choice kept in the sheet's Settings, so that every device follows it.
  setting(name) { return (this.config.find(r => r[0] === name) || [])[1] || ''; }
  setSetting(name, value) {
    this.config = [...this.config.filter(r => r[0] !== name), [name, value]]; this.write('config', this.config); Core.configure(this.config);
    this.settings = [...this.settings.filter(r => r[0] !== name), [name, value]]; this.calendarAt = 0; this.save(); this.push(0);
  }
  setConfig(rows) {
    if (this.settings.length && rows?.length) rows = [...rows.filter(r => !this.settings.some(s => s[0] === r[0])), ...this.settings]; // not sent yet
     if (!rows?.length || JSON.stringify(rows) === JSON.stringify(this.config)) return; this.config = rows; this.write('config', rows); Core.configure(rows); this.onChange(); }
  takeSugg(list) { let c = false; for (const s of list) { const a = this.sugg.get(s.id); if (a && a.state !== 'new') continue; if (JSON.stringify(a) !== JSON.stringify(s)) { this.sugg.set(s.id, s); c = true; } } if (c) { this.save(); this.onChange(); } }
  // Usage: counts and times only, never what a task says.
  count(name, ms) {
    const d = Core.iso(new Date()), u = this.usage[d] = this.usage[d] || {};
    u[name] = (u[name] || 0) + 1; if (ms != null) { const k = name + '_ms'; (u[k] = u[k] || []).push(Math.round(ms)); if (u[k].length > 60) u[k].shift(); }
    u.v = (u.v || 0) + 1; u.sent = 0; this.save(); this.push();
  }
  note(screen, text) { const d = Core.iso(new Date()), u = this.usage[d] = this.usage[d] || {}; (u.notes = u.notes || []).push({ screen, text, at: new Date().toTimeString().slice(0, 5) }); u.v = (u.v || 0) + 1; u.sent = 0; this.save(); this.push(); }
  setStatus(s) { if (s !== this.status) { this.status = s; document.dispatchEvent(new Event('syncstatus')); } }
  connect(remote) { this.remote = remote; this.push(0); }
  push(wait = 700) { if (!this.remote) return; clearTimeout(this.pushT); this.pushT = setTimeout(() => this.send(), wait); }
  async send() {
    if (this.sending) { this.again = true; return; }
    this.sending = true; const ids = this.inFlight = [...this.dirty]; this.dirty.clear(); // edits made while sending count as new
    try {
      const sent = ids.map(id => this.items.get(id)).filter(Boolean);
      const usage = Object.entries(this.usage).filter(([, u]) => u.sent !== u.v).map(([d, u]) => [d, u, u.v]);
      await this.remote.sync(sent, usage.map(([d, u]) => ({ id: d + '-' + this.device, ...u, sent: undefined })));
      this.inFlight = [];
      const keep = Core.addDays(Core.iso(new Date()), -30);
      for (const [d, u, v] of usage) { u.sent = v; if (d < keep) delete this.usage[d]; }
      this.setStatus('synced'); this.fails = 0; this.save();
    } catch (e) { this.error = String(e?.message || ''); ids.forEach(id => this.dirty.add(id)); this.inFlight = []; this.save(); this.setStatus('waiting'); this.fails = (this.fails || 0) + 1; this.again = false; setTimeout(() => this.push(0), Math.min(300000, 5000 * 2 ** this.fails)); }
    this.sending = false; if (this.again || (this.dirty.size && this.status === 'synced')) { this.again = false; this.push(); }
  }
}

// Trial version, inside Claude: a private database that follows the owner's account.
async function claudeRemote(store) {
  if (!window.claude?.use) return null;
  const db = await window.claude.use('db'); if (!db) return null;
  const clean = o => JSON.parse(JSON.stringify(o));
  let first, left = 2; const ready = new Promise(r => (first = r)), part = s => { if (!s.metadata?.fromCache && --left === 0) { store.loaded = true; first(); store.onChange(); } };
  db.collection('items').onSnapshot(s => { store.take(s.docs.map(d => ({ ...d.data(), id: d.id }))); part(s); }, () => store.setStatus('waiting'));
  // Imported tasks arrive as a few large documents; anything changed since then is in 'items' and wins.
  db.collection('imports').onSnapshot(s => { s.docs.forEach(d => store.take(d.data().items || [])); part(s); }, () => store.setStatus('waiting'));
  db.collection('suggestions').onSnapshot(s => store.takeSugg(s.docs.map(d => ({ ...d.data(), id: d.id }))), () => {});
  return {
    async sync(items, usage) {
      await Promise.race([ready, new Promise((_, no) => setTimeout(() => no(new Error('offline')), 20000))]);
      for (let i = 0; i < items.length; i += 8) await Promise.all(items.slice(i, i + 8).map(async it => {
        const ref = db.doc('items/' + it.id), cur = await ref.get();
        await ref.set(clean(cur.exists ? Core.merge(cur.data(), it) : it));
      }));
      for (const u of usage) await db.doc('usage/' + u.id).set(clean(u));
    },
    suggestion: s => db.doc('suggestions/' + s.id).set(clean(s)),
  };
}

// Own version: the script attached to the Google Sheet. The address and key are typed once per device.
function sheetRemote(store, url, key) {
  const call = async body => {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key, ...body }) });
    const j = await r.json(); if (!j.ok) throw new Error(j.error || 'refused'); return j;
  };
  const onCalendar = x => x.time || x.repeat === 'yearly' || Math.max(x.t?.time || 0, x.t?.day || 0) > Date.now() - 300000;
  const remote = {
    async sync(items, usage) {
      const settings = store.settings, j = await call({ action: 'sync', since: store.cursor, items, usage, config: store.config, settings });
      store.settings = store.settings.filter(s => !settings.includes(s)); store.can = j.can || {};
      store.cursor = j.cursor; store.loaded = true; store.take(j.items); store.takeSugg(j.suggestions || []); store.setConfig(j.config); store.error = ''; store.save(); store.onChange();
      if (items.some(onCalendar)) store.calendarAt = 0;
      if (store.can.calendar) remote.calendar();
    },
    // Apart from the sync, because Google takes a few seconds: at most every two minutes, when you come back to the app, or right after a change that belongs in the calendar.
    async calendar() {
      if (store.calendarBusy || Date.now() - (store.calendarAt || 0) < 120000) return;
      store.calendarBusy = true; store.calendarAt = Date.now();
      try {
        const j = await call({ action: 'calendar', app: location.origin + location.pathname }); store.calendarError = j.failed ? 'Some calendars didn’t answer.' : '';
        if (!j.off && JSON.stringify(j.events) !== JSON.stringify(store.events)) { store.events = j.events; store.save(); store.onChange(); }
        if (j.changed) store.push(0);
      } catch (e) { store.calendarError = String(e?.message || ''); }
      store.calendarBusy = false; if (!store.calendarAt) store.push(0);
    },
    calendars: () => call({ action: 'calendars' }).then(j => j.calendars),
    connectClaude: (url, token) => call({ action: 'claude', url, token }).then(() => { store.can = { ...store.can, claude: true }; store.save(); }),
    ask: () => call({ action: 'ask' }),
    suggestion: s => call({ action: 'suggestion', id: s.id, state: s.state }),
  };
  const poll = () => { if (!document.hidden) store.push(0); };
  // Coming back, often straight from Google Calendar, asks for the meetings again, unless that was seconds ago.
  const back = () => { if (!document.hidden && Date.now() - (store.calendarAt || 0) > 15000) store.calendarAt = 0; poll(); };
  document.addEventListener('visibilitychange', back); addEventListener('online', back); setInterval(poll, 30000);
  return remote;
}
