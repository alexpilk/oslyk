// Pure logic: dates, reading typed text, merging edits. No DOM, so it can be tested in Node.
(function (root) {
  const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const SIZES = [5, 15, 30, 60, 120, 240, 999];
  const SIZE_LABEL = { 5: '5 min', 15: '15 min', 30: '30 min', 60: '1 hour', 120: '2 hours', 240: 'half a day', 999: 'big' };
  const TAGS = {}; // work codes, such as one letter pair and the sign shown for it; filled by configure()
  const AREAS = ['Work', 'Home', 'Errands', 'Money', 'Health', 'Music', 'Video & posts', 'Fun', 'Other'];

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const date = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = date(s); d.setDate(d.getDate() + n); return iso(d); };
  const monday = s => addDays(s, -((date(s).getDay() + 6) % 7));
  const nextWeekday = (today, i) => addDays(today, (i - date(today).getDay() + 7) % 7);
  const nextMonths = (s, n) => { const d = date(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
  const nextMonthDay = (today, m, d) => {
    const y = date(today).getFullYear(), s = iso(new Date(y, m, d, 12));
    return s < today ? iso(new Date(y + 1, m, d, 12)) : s;
  };

  const RULES = [
    ['Money', /\btax|invoice|transfer|invest|\bbank|refund|insurance/i],
    ['Health', /doctor|dentist|glasses|rehab|blood test/i],
    ['Errands', /^(send|buy|get|return|sell|order|pick up)\b|returns/i],
    ['Music', /\balbum\b|\bbass\b|drums?\b|\bmix(ing)?\b|guitar|synth|piano|\bsong/i],
    ['Video & posts', /\bfilms?\b|video|photo|\bposts?\b|\bstory\b/i],
    ['Home', /clean|kitchen|\btable\b|\bdoor|unpack|\bdesk\b|install|laundry|meal|cook|fridge|office|hang /i],
  ];
  // Own words and codes: rows of [name, value], e.g. ['code ab', '🔵'] or ['area Garden', 'lawn, hedge'].
  let own = [];
  function configure(rows) {
    for (const k in TAGS) delete TAGS[k]; own = [];
    for (const [n, v] of rows || []) {
      let m = String(n).match(/^code (\w{1,6})$/i); if (m && v) { TAGS[m[1].toLowerCase()] = String(v); continue; }
      m = String(n).match(/^area (.+)$/i); const w = String(v).split(',').map(x => x.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).filter(Boolean); if (m && w.length) own.push([m[1].trim(), new RegExp('(?<![\\p{L}])(' + w.join('|') + ')', 'iu')]);
    }
  }
  const codeStart = () => new RegExp('^(' + (Object.keys(TAGS).join('|') || '(?!)') + ')\\b\\s*[:\\-]?\\s*', 'i');
  // Polish names of days and months are read as the English ones.
  const PL = [['monday', 'poniedzia[łl](?:ek|ku)'], ['tuesday', 'wtor(?:ek|ku)'], ['wednesday', '[śs]rod[aęey]'], ['thursday', 'czwart(?:ek|ku)'], ['friday', 'pi[ąa]t(?:ek|ku)'], ['saturday', 'sobot[aęey]'], ['sunday', 'niedziel[aęei]']];
  const PL_MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'wrze[śs]nia', 'pa[źz]dziernika', 'listopada', 'grudnia'];
  function english(s) {
    for (const [en, pl] of PL) s = s.replace(new RegExp(`(?<!\\p{L})(?:(co|w|we|do)\\s+)?${pl}(?!\\p{L})`, 'giu'), (_, w) => ({ co: 'every ', do: 'by ', w: 'on ', we: 'on ' }[(w || '').toLowerCase()] || '') + en);
    PL_MONTHS.forEach((pl, i) => { s = s.replace(new RegExp(`(\\d\\s+)${pl}(?!\\p{L})`, 'giu'), '$1' + MONTHS[i]); });
    return s.replace(/(?<!\p{L})co\s+(tydzień|miesiąc|rok)(?!\p{L})/giu, (_, u) => 'every ' + { t: 'week', m: 'month', r: 'year' }[u[0].toLowerCase()]);
  }
  const words = s => (s.toLowerCase().match(/\p{L}{3,}/gu) || []);

  // Every filed task teaches the guesses. Areas the person chose themselves count three times.
  function learn(items) {
    const m = new Map();
    for (const it of items) {
      if (!it.area || it.area === 'Other' || it.tag) continue;
      const w = it.t && it.t.area > (it.created || 0) ? 3 : 1;
      for (const x of new Set(words(it.text))) {
        const c = m.get(x) || {}; c[it.area] = (c[it.area] || 0) + w; m.set(x, c);
      }
    }
    return m;
  }
  function guessArea(text, model) {
    const score = {};
    for (const x of new Set(words(text))) {
      const c = model && model.get(x); if (!c) continue;
      const total = Object.values(c).reduce((a, b) => a + b, 0);
      for (const a in c) if (c[a] >= 2 && c[a] / total >= 0.6) score[a] = (score[a] || 0) + c[a];
    }
    const learned = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
    if (learned && learned[1] >= 3) return learned[0];
    const r = [...own, ...RULES].find(([, re]) => re.test(text));
    return r ? r[0] : learned ? learned[0] : 'Other';
  }
  function guessSize(text) {
    if (/\b(project|album|cleanup|clean up|renovat|research|migrat)/i.test(text)) return 240;
    if (/\b(clean|unpack|cook|write|review|meal prep|finish|install|figure)\b/i.test(text)) return 60;
    if (/\b(ask|call|check|send|pay|book|email|reply|transfer|invoice|przelew)/i.test(text)) return 15;
    return 30;
  }

  // A follow-up is something to look at again, not to do: its day is the day to check back, a week from now unless another one is named.
  const followUp = (o, today) => { Object.assign(o, { state: 'waiting', check: o.day || o.check || addDays(today, 7), day: '', time: '', repeat: '', later: false }); for (const k of ['days', 'implied', 'every']) delete o[k]; return o; };

  // One typed line -> the fields of a task. `now` is the time of day, for times typed without a day.
  // A repeat on several weekdays also gets `days`, one date for each, and parseNote makes a task of each. `implied` marks a day that only the time gave.
  function parse(raw, today, model, now = '00:00') {
    const text = raw.replace(/^\s*(?:[*•]|-(?!-)|\[[ x]?\])\s*/i, '').trim();
    const o = { text, name: '', area: '', tag: '', later: false, must: false, state: 'open', day: '', time: '', repeat: '', project: '', check: '', meeting: false };
    let s = english(text);
    const cut = re => { const m = s.match(re); if (m) s = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); return m; };

    let m = cut(codeStart());
    if (m && s) { o.tag = m[1].toLowerCase(); o.area = 'Work'; } else if (m) s = english(text);
    if (cut(/!+\s*$/)) o.must = true;
    // “follow-up: refund” loses the label, “follow up with Mia” keeps it, because it is part of the name.
    if (cut(/^follow[\s-]?ups?\s*[:–-]\s*(?=\S)/i) || /^follow[\s-]?up\s+\S/i.test(s) || cut(/\s+-*\s*(wait|waiting|czekam)\s*$/i)) o.state = 'waiting';
    if (cut(/\s+-*\s*(later|someday|kiedyś)\s*$/i)) o.later = true;

    const WD = '(sun|mon|tue|wed|thu|fri|sat)(?:day|s|sday|nesday|rsday|urday)?';
    const TM = '(?:\\s+(?:at\\s+)?(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm)?(?![\\d\\p{L}.]))?';
    const MN = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)', month = x => MONTHS.indexOf(x.slice(0, 3).toLowerCase());
    const clock = (h, mi, ap) => {
      if (h == null) return ''; h = +h;
      if (!ap && mi == null && h >= 1 && h <= 6) h += 12; // “fri 5” is five in the afternoon
      if (ap && /pm/i.test(ap) && h < 12) h += 12; if (ap && /am/i.test(ap) && h === 12) h = 0;
      return h < 24 && +(mi || 0) < 60 ? `${pad(h)}:${mi || '00'}` : '';
    };
    const EACH = `(?:${WD}\\b|weekdays?\\b|${MN}\\b)`, dates = l => [...new Set(l)].map(i => nextWeekday(today, i)).sort();
    if ((m = cut(new RegExp(`\\b(?:every\\s+(?:week\\s?days?|work(?:ing)?\\s?days?)|(?:every\\s+)?(?:weekdays|mon(?:day)?\\s*[-–]\\s*fri(?:day)?))\\b${TM}`, 'iu')))) {
      o.repeat = 'weekly'; o.days = dates([1, 2, 3, 4, 5]); o.day = o.days[0]; o.time = clock(m[1], m[2], m[3]);
    } else if ((m = cut(new RegExp(`\\bevery\\s+(${WD}(?:\\s*(?:,|&|\\band\\b|\\bi\\b)\\s*(?:and\\s+|every\\s+)?${WD})+)\\b${TM}`, 'iu')))) {
      o.repeat = 'weekly'; o.days = dates(m[1].toLowerCase().match(/\b(sun|mon|tue|wed|thu|fri|sat)/g).map(x => DAYS.indexOf(x))); o.day = o.days[0]; o.time = clock(...m.slice(-3));
    } else if ((m = cut(/\bevery\s+(other|second|\d{1,2}|two|three|four|six)\s+(day|week|month|year)s?\b/i))) {
      const n = +m[1] || { three: 3, four: 4, six: 6 }[m[1].toLowerCase()] || 2; o.repeat = { day: 'daily', week: 'weekly', month: 'monthly', year: 'yearly' }[m[2].toLowerCase()]; if (n > 1) o.every = n;
    } else if (!new RegExp(`\\bevery\\s+${EACH}`, 'i').test(s) && (m = cut(new RegExp(`\\b(?:every\\s*day|daily|codziennie)(?!\\p{L})${TM}`, 'iu')))) {
      o.repeat = 'daily'; o.day = today; o.time = clock(m[1], m[2], m[3]);
    } else if ((m = cut(new RegExp(`\\bevery\\s+${WD}\\b${TM}`, 'iu')))) {
      o.repeat = 'weekly'; o.day = nextWeekday(today, DAYS.indexOf(m[1].toLowerCase())); o.time = clock(m[2], m[3], m[4]);
    } else if ((m = cut(new RegExp(`\\bevery\\s+${MN}(?:\\s+(\\d{1,2}))?\\b`, 'i')))) {
      o.repeat = 'yearly'; o.day = nextMonthDay(today, month(m[1]), +(m[2] || 1));
    } else if ((m = cut(/\bevery\s+(week|month|year)\b|\b(weekly|monthly|yearly)\b/i))) {
      o.repeat = (m[1] ? m[1] + 'ly' : m[2]).toLowerCase();
    } else if (/\bannual\b/i.test(s)) o.repeat = 'yearly';
    // Dates in numbers, and days counted from now.
    const real = (y, mo, d) => { const s = iso(new Date(y, mo - 1, d, 12)); return s === `${y}-${pad(mo)}-${pad(d)}` ? s : ''; };
    if (!o.day && (m = s.match(/(?<![\d.\/-])(20\d\d)-(\d\d)-(\d\d)(?![\d.\/-])/)) && real(+m[1], +m[2], +m[3])) { o.day = real(+m[1], +m[2], +m[3]); m = cut(new RegExp(`(?:\\b(?:on|by)\\s+)?${m[0]}${TM}`, 'iu')); o.time = clock(m[1], m[2], m[3]); }
    if (!o.day && (m = s.match(/(?<![\d.\/-])(\d{1,2})[.\/](0\d|1[0-2])(?:[.\/](20\d\d))?\.?(?![\d\/-])(?!\s*(?:km|kg|zł|pln|eur|usd|%|€|\$))/iu))) {
      const y = +(m[3] || today.slice(0, 4)), d = real(y, +m[2], +m[1]), n = m[3] || d >= today ? d : real(y + 1, +m[2], +m[1]);
      if (n) { o.day = n; m = cut(new RegExp(`(?:\\b(?:on|by)\\s+)?${m[0].replace(/[.\/]/g, '\\$&')}${TM}`, 'iu')); o.time = clock(m[1], m[2], m[3]); }
    }
    if (!o.day && (m = cut(/\b(?:in\s+(?=\d|an?\s|one|two|three|four)|za\s+)(?:(\d{1,3}|an?|one|two|three|four)\s+)?(days?|weeks?|months?|dni|dzień|tydzień|tygodnie|miesiąc|miesiące)(?!\p{L})/iu))) {
      const n = +m[1] || { two: 2, three: 3, four: 4 }[(m[1] || '').toLowerCase()] || 1, u = m[2].toLowerCase();
      o.day = /^d/.test(u) ? addDays(today, n) : /^(w|t)/.test(u) ? addDays(today, 7 * n) : nextMonths(today, n);
    }
    if (!o.day && (m = cut(new RegExp(`\\bnext\\s+(?:${WD}|week|month)(?!\\p{L})${TM}`, 'iu')))) {
      const nextMon = addDays(monday(today), 7);
      o.day = m[1] ? addDays(nextMon, (DAYS.indexOf(m[1].toLowerCase()) + 6) % 7) : /week/i.test(m[0]) ? nextMon : nextMonths(today.slice(0, 8) + '01', 1); o.time = clock(m[2], m[3], m[4]);
    }
    if (!o.day) {
      const wd = new RegExp(`\\b(?:(?:on|by)\\s+)?${WD}\\b${TM}`, 'iu'), w = s.match(wd);
      // "sun" and "sat" are also ordinary words, so they count only at the end or with a time.
      if (w && (w[2] || !/^((on|by)\s+)?(sun|sat)$/i.test(w[0].trim()) || w.index + w[0].length === s.length) && (m = cut(wd))) {
        o.day = nextWeekday(today, DAYS.indexOf(m[1].toLowerCase())); o.time = clock(m[2], m[3], m[4]);
      } else if ((m = cut(new RegExp(`(?<!\\p{L})(?:by\\s+)?(today|tonight|this\\s+(?:morning|afternoon|evening)|tomorrow|dziś|dzisiaj|jutro|pojutrze)(?!\\p{L})${TM}`, 'iu')))) {
        o.day = addDays(today, /^poj/i.test(m[1]) ? 2 : /^(tom|jut)/i.test(m[1]) ? 1 : 0); o.time = clock(m[2], m[3], m[4]);
      } else if ((m = s.match(new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?(?:\\s+${MN})?\\s*[-–]\\s*\\d{1,2}(?:st|nd|rd|th)?\\s+${MN}\\b`, 'i')))) {
        const d = +m[0].match(/\d+/)[0]; if (d >= 1 && d <= 31) o.day = nextMonthDay(today, month(m[1] || m[2]), d); // “14 jan - 22 jan” starts on the first day, and the name keeps both
      } else if ((m = cut(new RegExp(`\\b(?:on\\s+|by\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MN}\\b${TM}`, 'iu')))) {
        if (+m[1] >= 1 && +m[1] <= 31) { o.day = nextMonthDay(today, month(m[2]), +m[1]); o.time = clock(m[3], m[4], m[5]); }
      } else if ((m = cut(new RegExp(`\\b(?:on\\s+|by\\s+)?${MN}\\s+(\\d{1,2})(?:(?:st|nd|rd|th)\\b|(?=\\s*$|\\s+at\\b|\\s+\\d))${TM}`, 'iu')))) {
        if (+m[2] >= 1 && +m[2] <= 31) { o.day = nextMonthDay(today, month(m[1]), +m[2]); o.time = clock(m[3], m[4], m[5]); }
      } else if ((m = cut(new RegExp(`\\b(?:on|by)\\s+the\\s+(\\d{1,2})(?:st|nd|rd|th)\\b${TM}`, 'iu')))) {
        const first = today.slice(0, 8) + '01', at = [0, 1, 2].map(n => addDays(nextMonths(first, n), m[1] - 1)).find(d => d >= today && +d.slice(8) === +m[1]); if (at) { o.day = at; o.time = clock(m[2], m[3], m[4]); }
      } else if ((m = cut(/\b(?:(?:at|by)\s+)?(?:the\s+)?end\s+of\s+(?:the\s+)?month\b/i))) o.day = addDays(nextMonths(today.slice(0, 8) + '01', 1), -1);
    }
    // A time that stands apart from the day. Without any day it means today, or tomorrow once that time has passed.
    if (!o.time) {
      const dated = o.day || o.repeat;
      if ((m = cut(/\b(?:(?:at|from)\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*[-–]\s*\d{1,2}(?::\d{2})?\s*(am|pm)\b/i))) o.time = clock(m[1], m[2], m[3] || m[4]);
      else if ((m = cut(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i) || cut(/(?<![\d:])(?:\bat\s+)?([01]\d|2[0-3]|[6-9]):([0-5]\d)(?![\d:])/i) || cut(/\bat\s+([7-9]|1\d|2[0-3])\s*$/i) || (dated && (cut(/\bat\s+(\d{1,2})\b/i) || cut(/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/))))) o.time = clock(m[1], m[2], m[3]);
      if (o.time && !dated) { o.day = o.time < now ? addDays(today, 1) : today; o.implied = true; }
      else if (o.time && !o.day && o.repeat) o.day = today;
    }
    if (!o.tag && (m = s.match(/^([\p{L}][\p{L}\d ]{2,18}):\s+(\S.*)$/u))) { o.project = m[1].trim().toLowerCase(); s = m[2]; }
    o.name = s || text;
    if (o.state === 'waiting') followUp(o, today);
    o.meeting = !!o.time && /\b(standup|stand-up|sync|meeting|meet|1:1|retro|planning|demo|call with)\b/i.test(o.name);
    if (!o.area) o.area = guessArea(o.project ? o.project + ' ' + o.name : o.name, model);
    o.size = o.meeting ? 30 : guessSize(text);
    return o;
  }

  // One line with several things, such as “milk, call bank, clean desk”, is several tasks. A shopping list, “buy milk, eggs, bread”, stays one.
  function sentence(raw) {
    const lines = raw.split(/\r?\n/); if (lines.filter(l => l.trim()).length !== 1) return lines;
    const p = raw.split(/[,;](?=\s)/).map(x => x.trim()).filter(Boolean);
    if (p.length < 3 || p.some(x => x.split(/\s+/).length > 7)) return lines;
    const goods = /^(buy|get|order|pack|bring|take|send|pick up|kupić|kup|zamówić|spakować)\s/i.test(p[0].replace(codeStart(), ''));
    return goods && p.slice(1).every(x => x.replace(/^(and|i)\s+/i, '').split(/\s+/).length < 2) || /^[^:]{2,30}:\s/.test(p[0]) ? lines : p.map(x => x.replace(/^(and|i)\s+(?=\S)/i, ''));
  }

  // A pasted note -> tasks. Headings such as "follow-up:" apply to the lines below them.
  // `here` is the day it is typed under: it counts unless the text names another one.
  function parseNote(raw, today, model, now, here) {
    const out = []; let head = null;
    for (const line of sentence(raw)) {
      const l = line.replace(/^\s*[*•]\s*/, '').trim();
      if (!l) continue;
      if (/^[-–—_=\s]+$/.test(l)) { head = null; continue; }
      if (/^[^:]{2,30}:$/.test(l)) { head = /follow|wait|czek/i.test(l) ? 'wait' : /non.?neg|must|urgent/i.test(l) ? 'must' : /later|someday/i.test(l) ? 'later' : null; continue; }
      const o = parse(line, today, model, now);
      if (head === 'wait' && o.state === 'open') followUp(o, today);
      if (head === 'must') o.must = true;
      if (head === 'later') o.later = true;
      const { days, implied, ...one } = o; if (here && (implied || !o.day)) { if (o.state === 'waiting') one.check = here; else if (!o.later) one.day = here; }
      out.push(...(days || ['']).map(day => (days ? { ...one, day } : one)));
    }
    return out;
  }

  const same = s => s.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();

  // Two versions of one task: each field keeps its newest value, so edits to different fields both survive.
  function merge(a, b) {
    if (!a) return b; if (!b) return a;
    const o = { ...a, t: { ...a.t } };
    for (const k of Object.keys(b)) {
      if (k === 't' || k === 'id') continue;
      const ta = (a.t && a.t[k]) || a.created || 0, tb = (b.t && b.t[k]) || b.created || 0;
      if (!(k in a) || tb > ta) { o[k] = b[k]; if (b.t && b.t[k]) o.t[k] = b.t[k]; }
    }
    return o;
  }

  function nextDue(it, today) {
    let d = it.day || today; const n = it.every || 1; // every n days, weeks, months or years
    do {
      d = it.repeat === 'daily' ? addDays(d, n) : it.repeat === 'weekly' ? addDays(d, 7 * n) : nextMonths(d, n * (it.repeat === 'yearly' ? 12 : 1));
    } while (d <= today);
    return d;
  }
  // Repeats stay hidden until their time: yearly ones show four weeks ahead, others in their own week.
  const visible = (it, today) => !it.later && (!it.day || it.day <= addDays(monday(today), 6) || (it.repeat === 'yearly' && it.day <= addDays(today, 28)));

  // After this many misses in a row the app asks about a routine, and after twice as many it pauses by itself.
  const patience = it => (it.repeat === 'daily' ? 7 : 3);

  // What changes when days and weeks pass. Returns the fields to set, or null.
  function roll(it, today) {
    if (it.state !== 'open' || it.later) return null;
    const wk = monday(today), p = {};
    if (it.meeting) { if (it.day && it.day < wk) { if (it.repeat) p.day = nextDue({ ...it }, addDays(wk, -1)); else p.state = 'done'; } return Object.keys(p).length ? p : null; }
    const late = it.day && it.day < today && it.repeat === 'daily' ? { day: today } : it.day && it.day < wk && it.repeat === 'weekly' ? { day: nextDue(it, addDays(wk, -1)) } : null;
    if (late) { late.missed = (it.missed || 0) + 1; return late.missed >= 2 * patience(it) ? { later: true, day: '', week: '', missed: 0, paused: true } : late; }
    if (it.day && it.day < today && !it.repeat) { p.day = ''; p.time = ''; if (!it.from) p.from = it.day; } // `from` is the day it was first meant for
    if (it.week && it.week < wk && visible(it, today) && !it.repeat) { p.week = wk; p.carried = (it.carried || 0) + Math.round((date(wk) - date(it.week)) / 6048e5); }
    return Object.keys(p).length ? p : null;
  }

  const api = { configure, codeStart, DAYS, MONTHS, SIZES, SIZE_LABEL, TAGS, AREAS, iso, date, addDays, monday, learn, guessArea, parse, parseNote, followUp, same, merge, nextDue, visible, roll, patience };
  if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(this);
