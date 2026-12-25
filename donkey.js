// The donkey. He stands on the line below a section, only where nothing else is, and ducks behind that line when the place is needed.
// Nothing here can be tapped or keeps a task from being tapped. Between two moves nothing runs, so he costs no battery.
const Donkey = (() => {
  const ART = `<svg viewBox="-130 -20 833 760">
<g class="d-all">
<g class="d-tail"><path class="d-skin d-line" d="M88 490C52 500 40 540 32 588L46 592C54 566 60 556 66 540Z"/><path class="d-dark" d="M33 584C14 590 8 604 4 614L11 614C10 624 6 630 0 635C10 638 22 636 29 631L31 635C46 622 50 606 47 592Z"/></g>
<g class="d-leg d-b d-l1"><path class="d-far d-line" d="M158 630L168 690Q172 704 190 706Q208 707 218 701L216 630Z"/><path class="d-dark" d="M167 686Q192 688 216 683L219 700Q200 710 176 703Z"/></g>
<g class="d-leg d-a d-l2"><path class="d-far d-line" d="M350 630L357 694Q362 711 384 713Q402 713 410 706L421 600Z"/><path class="d-dark" d="M356 688Q382 694 411 688L410 707Q386 718 362 709Z"/></g>
<path class="d-skin" d="M104 472C70 494 58 545 62 580C64 604 80 622 77 642L150 650Q250 674 340 658Q400 644 422 600Q441 556 440 500L300 440Z"/>
<path class="d-line" d="M104 472C70 494 58 545 62 580C64 604 76 616 78 634M152 649Q250 674 340 658Q400 644 422 600Q441 556 440 512"/>
<path class="d-shade" d="M306 478Q352 548 440 549L442 508Q370 512 306 478Z"/>
<path class="d-shade" d="M104 474Q92 482 84 490Q130 486 178 486Q206 484 222 462Z"/>
<g class="d-leg d-a d-l3"><path class="d-skin" d="M66 590Q82 622 77 642C74 664 82 690 86 704Q92 718 114 718Q134 718 140 710C142 696 136 676 137 664C142 654 158 646 161 607L130 560Z"/><path class="d-line" d="M78 632C74 664 82 690 86 704Q92 718 114 718Q134 718 140 710C142 696 136 676 137 664C142 654 160 648 161 607"/><path class="d-dark" d="M84 692Q110 698 138 692L141 710Q112 724 88 712Z"/></g>
<g class="d-leg d-b d-l4"><path class="d-skin" d="M260 629C264 660 268 690 274 706Q282 724 306 725Q324 725 330 717C332 690 332 660 338 629L300 590Z"/><path class="d-line" d="M260 629C264 660 268 690 274 706Q282 724 306 725Q324 725 330 717C332 690 332 660 338 629"/><path class="d-dark" d="M271 698Q300 702 331 697L332 718Q300 732 276 716Z"/></g>
<g class="d-load">
<g class="d-box"><path fill="#dc5551" d="M53 345H97Q104 346 108 354L112 359H228V471H53Q43 470 43 460V355Q44 346 53 345Z"/><path fill="#ff6762" d="M53 385H94Q100 385 103 379Q106 371 113 371H178Q187 372 187 381V461Q186 471 177 471H53Q43 470 43 460V394Q44 385 53 385Z"/></g>
<g class="d-box"><path fill="#3fab89" d="M170 246H208Q218 247 218 257V359H170Z"/><path fill="#4bd099" d="M80 246H172Q182 247 182 257V349Q181 359 172 359H110Q104 345 96 345H69V257Q70 247 80 246Z"/><path class="d-mark" d="M98 303L116 322L154 283"/></g>
<g class="d-box"><path fill="#e7a433" d="M97 143H206Q214 144 214 152V236Q213 245 205 245H97Z"/><path fill="#fec841" d="M89 160H198V236Q197 245 188 245H99Q90 244 89 234Z"/><path fill="#f0b130" d="M97 143H190Q198 144 198 152V169H89V151Q90 143 97 143Z"/><path class="d-pin" d="M114 136V152M171 136V152"/></g>
</g>
<g class="d-head">
<g class="d-ear d-ear2"><path class="d-skin d-line" d="M420 170C414 110 452 8 496 5C528 14 526 100 514 134C506 164 494 190 474 214Z"/><path class="d-pale" d="M494 47C508 70 502 110 496 132C488 160 480 182 466 200L450 180C450 130 466 70 494 47Z"/><path class="d-line" d="M494 46C466 70 446 130 452 186"/></g>
<path class="d-dark" d="M290 232C282 208 246 220 230 250Q238 254 245 254C226 272 212 292 210 312Q218 313 226 310C212 332 202 352 208 372Q216 371 221 368C210 388 212 404 216 419Q222 419 227 417C224 434 226 446 230 456Q222 464 212 467Q230 472 252 440L262 330Z"/>
<path class="d-skin" d="M285 240C250 268 234 330 237 380C239 420 254 420 243 442Q236 462 212 469L230 520H330L306 478Q360 512 420 514C500 518 566 486 570 420C570 386 550 372 546 340C540 270 516 226 474 206Q400 160 300 214Z"/>
<path class="d-line" d="M306 478Q360 512 420 514C500 518 566 486 570 420C570 386 550 372 546 340C540 270 516 226 474 206M285 240Q283 238 281 236"/>
<path class="d-pale" d="M364 450C366 396 422 366 484 364Q536 364 561 391Q569 406 567 420C562 482 500 514 420 511H402Q364 490 364 450Z"/>
<g class="d-eyes"><g class="d-look"><ellipse class="d-dark" cx="362" cy="348" rx="17" ry="20.500"/><ellipse class="d-dark" cx="513" cy="337" rx="14" ry="18"/><circle class="d-glint" cx="367" cy="340" r="5.5"/><circle class="d-glint" cx="517" cy="330" r="5"/></g></g>
<ellipse class="d-dark" cx="442.500" cy="416" rx="8" ry="11" transform="rotate(-32 442.500 416)"/><ellipse class="d-dark" cx="529" cy="409" rx="7" ry="10.500" transform="rotate(22 529 409)"/>
<g class="d-mouth"><path class="d-line" d="M455 473Q480 467 502 470"/><path class="d-straw" d="M494 471L548 494M498 470L556 474M488 472L528 508"/></g>
<path class="d-dark" d="M336 208V170C350 152 372 142 396 137C402 140 400 148 393 158C420 152 450 154 463 164Q466 172 452 176L444 179C462 186 474 202 475 214Q464 220 451 214C456 236 452 248 446 252Q434 250 408 221C408 234 404 240 400 240C388 236 384 204 346 203Z"/>
<g class="d-ear d-ear1"><path class="d-skin" d="M288 241C250 200 228 140 231 84C234 30 246 4 262 3C300 14 344 110 340 210L316 232Z"/><path class="d-line" d="M288 241C250 200 228 140 231 84C234 30 246 4 262 3C300 14 344 110 340 210"/><path class="d-pale" d="M266 47C248 66 252 110 258 138C266 180 286 212 302 220L311 214C312 130 292 68 266 47Z"/><path class="d-dim" d="M290 84C300 130 284 170 302 220L311 214C312 160 304 112 290 84Z"/><path class="d-line" d="M267 47C296 70 316 140 313 216"/></g>
</g>
</g>
<g class="d-hay"><path class="d-bale" d="M560 732Q566 690 604 676Q622 660 644 678Q680 690 690 732Z"/><path class="d-straw" d="M578 724L600 688M606 728L612 676M634 728L628 672M660 726L644 690M590 700L652 712M600 716L668 700M574 704L560 692M676 700L690 686M622 674L616 658"/></g>
</svg>`;
  const RATIO = 833 / 760, still = matchMedia('(prefers-reduced-motion:reduce)'), wide = matchMedia('(min-width:1000px)');
  const box = document.createElement('div'); box.id = 'donkey'; box.ariaHidden = 'true'; box.innerHTML = `<div class="d-duck"><div class="d-turn">${ART}</div></div>`; document.body.append(box);
  const duck = box.firstChild, turn = duck.firstChild, loads = [...box.querySelectorAll('.d-box')], pick = l => l[Math.floor(Math.random() * l.length)];
  let at = null, x = 0, timer, looking, moves = 0, met = false, due = 0, seen = scrollY, scrolled = 0, away = 0;
  const now = () => performance.now(), later = ms => { if (due > now() && due <= now() + ms) return; due = now() + ms; after(ms, show); }; // the soonest time he comes back
  const after = (ms, f) => { clearTimeout(timer); timer = setTimeout(f, ms); };
  const quiet = () => document.querySelector('dialog[open], .edit, .quick, .adding, .dragging'); // while you type or sort he stays, but doesn't walk about

  // --- where he can stand ---
  // A ground is a line to stand on: the end of a section, a category in Plan, or the end of the page, which on a short page is the edge of the screen.
  // Places are measured on the screen. Once he stands somewhere, `at.doc` is his place on the page, so scrolling never moves him.
  function grounds() {
    const out = [], add = (n, key, y, top) => { const r = n.getBoundingClientRect(); out.push({ key, y: r[y], top: top ?? r.top, left: r.left + 14, right: r.right - 14 }); };
    document.querySelectorAll('.week>.day, .week>.follow, .week>.past-days, .summary').forEach(n => add(n, n.dataset.drop || n.className.split(' ').slice(0, 2).join(' ') + (n.querySelector('h2 b')?.textContent || ''), 'bottom'));
    // In Plan: the rule under a closed category, or the coloured ground of an open one.
    document.querySelectorAll('.area').forEach(n => { const h = n.querySelector('h2'), f = n.querySelector('.first'), key = 'area ' + h.textContent; if (f) add(f, key, 'top', -1e4); else if (!h.nextElementSibling) add(h, key, 'bottom'); });
    out.push({ key: 'edge', y: Math.max(innerHeight, document.body.getBoundingClientRect().bottom), top: -1e5, left: 14, right: innerWidth - 14, edge: true }); return out;
  }
  // Everything he must not cover. On `coming` only what is on the screen counts, and also what floats above the page, which later may pass over him.
  function things(coming) {
    const out = [], put = (r, edge) => { if (r.width && (!coming || r.bottom > 0 && r.top < innerHeight)) out.push({ l: r.left - 8, r: r.right + 8, t: r.top, b: r.bottom, edge }); };
    const main = document.getElementById('main'), walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT), range = document.createRange();
    while (walk.nextNode()) { range.selectNodeContents(walk.currentNode); for (const r of range.getClientRects()) put(r); }
    main.querySelectorAll('.tick, .rank, .event, .card, .edit, .act, input, textarea, .chart, .strip').forEach(n => put(n.getBoundingClientRect())); main.querySelectorAll('.toggle').forEach(n => { const r = n.getBoundingClientRect(); put({ left: r.right - 26, right: r.right, width: 26, top: r.top, bottom: r.bottom }); }); if (matchMedia('(hover:none)').matches) main.querySelectorAll('.plus-here').forEach(n => put(n.getBoundingClientRect()));
    if (coming) document.querySelectorAll('#plus, #toast.on, header, .adding #add').forEach(n => put(n.getBoundingClientRect()));
    document.querySelectorAll('.day, .follow, .dump, .area, .past-days, .past-week, .summary').forEach(n => put(n.getBoundingClientRect(), true));
    const p = wide.matches && document.querySelector('.now')?.getBoundingClientRect(); if (p) out.push({ l: document.body.getBoundingClientRect().height > innerHeight + 1 ? -1e5 : p.right - 8, r: p.right + 8, t: -1e5, b: 1e5 }); // the panel stands still while the week scrolls
    return out;
  }
  function gaps(g, h, all) { // the free stretches of a ground, for a donkey of this height
    const top = g.y - h, in_ = all.filter(o => (g.edge || !o.edge) && o.b > top + 3 && o.t < g.y - 1).sort((a, b) => a.l - b.l), out = []; let l = g.left;
    for (const o of in_) { if (o.l - l >= h * RATIO * 1.15) out.push([l, o.l]); l = Math.max(l, o.r); }
    if (g.right - l >= h * RATIO * 1.15) out.push([l, g.right]); return out;
  }
  function places(coming) {
    const all = things(coming), out = [], bar = document.querySelector('header').getBoundingClientRect(), low = bar.width > innerWidth * .9 && bar.bottom > 0 ? bar.bottom : 0;
    for (const g of grounds()) for (const h of g.edge ? (wide.matches ? [150, 116, 92, 72] : [92, 64]) : wide.matches ? [92, 74, 58] : [66, 54, 46]) {
      if (g.y - h < g.top || coming && (g.y > innerHeight + 1 || g.y - h < low)) continue;
      const l = gaps(g, h, all); if (l.length) { l.forEach(([a, b]) => out.push({ ...g, h, a, b })); break; }
    }
    return out;
  }

  // --- moving ---
  const crisp = n => Math.round(n * devicePixelRatio) / devicePixelRatio; // between two pixels he would look blurred
  const put = () => { x = crisp(x); box.style.transform = `translate(${x}px, ${crisp(at.doc - at.h)}px)`; };
  const inView = y => y > 60 && y - at.h * .8 < innerHeight; // y: where his feet are on the screen
  const pose = (...c) => { box.classList.remove('walk', 'eat', 'nap', 'hop', 'ear', 'tail', 'blink', 'jump'); if (c.length) { void box.offsetWidth; box.classList.add(...c); } };
  function show() {
    if (document.hidden) return; if (at) return act(); if (now() - scrolled < 700) return later(700); // not while the page is moving
    const l = places(true); if (!l.length) return later(6000);
    const best = Math.max(...l.map(p => p.h)), p = pick(l.filter(p => p.h >= best * .7)), w = Math.round(p.h * RATIO);
    at = p; at.doc = p.y + scrollY; seen = scrollY; moves = 0; x = p.a + Math.random() * (p.b - p.a - w); pose(); duck.style.transition = 'none'; box.classList.remove('faded'); void box.offsetWidth; duck.style.transition = '';
    box.style.width = w + 'px'; box.style.height = p.h + 'px'; box.style.transition = 'none'; box.style.setProperty('--ln', Math.max(6.5, 640 / p.h)); turn.classList.toggle('left', x + w / 2 > (p.a + p.b) / 2); put();
    void box.offsetWidth; box.classList.add('up'); if (!still.matches) after(2500, act);
  }
  // He ducks behind his line, or, when there is no line any more, shrinks away right where he was on the screen, however the page has moved under him.
  function hide(again = 1500, gone) {
    if (at) {
      freeze(); const y = crisp(at.doc - at.h - seen); if (gone) box.style.transition = 'none'; met = false; at = null; due = 0; clearTimeout(timer); clearTimeout(away); away = 0; pose();
      box.classList.toggle('faded', !!gone); if (gone) box.style.transform = `translate(${x}px, ${y}px)`; box.classList.remove('up', 'met');
    }
    later(again);
  }
  // Out of sight he waits where he is. After a while he comes over to the part you are looking at.
  function wait() {
    const out = at && !inView(at.doc - scrollY); if (!out) { clearTimeout(away); away = 0; return; }
    if (!away) away = setTimeout(() => { away = 0; if (at && !inView(at.doc - scrollY)) hide(500); }, 17000);
  }
  function freeze() { // stop where he is, in the middle of a walk
    if (!box.classList.contains('walk')) return; x = new DOMMatrix(getComputedStyle(box).transform).e; box.style.transition = 'none'; put();
  }
  function walk(to) {
    const far = Math.abs(to - x), s = far / (at.h * .5); if (far < 6) return idle(); turn.classList.toggle('left', to < x);
    pose('walk'); box.style.transition = `transform ${s}s linear`; x = to; put(); after(s * 1000, idle);
  }
  const idle = () => { pose(); after(3000 + Math.random() * 6000, act); };
  const eat = () => { pose('eat'); after(6000, idle); };
  function act() {
    if (!at || met || still.matches || document.hidden) return; if (quiet()) { pose(pick(['ear', 'tail', 'blink'])); return after(4000 + Math.random() * 5000, act); } if (!inView(at.doc - scrollY)) return after(3000, act); if (++moves > 9) return hide();
    const w = at.h * RATIO, room = at.b - at.a - w, r = Math.random();
    if (r < .4 && room > w * .4) return walk(at.a + Math.random() * room);
    if (r < .55) return eat();
    if (r < .63) { pose('nap'); return after(9000, idle); }
    pose(pick(['ear', 'tail', 'blink'])); after(3000 + Math.random() * 5000, act);
  }

  // --- what the app tells him ---
  const same = () => at && grounds().find(g => g.key === at.key);
  // The page was drawn again: he goes along with his line. When the line is gone, or went out of sight while he was in sight, he leaves.
  function look(drawn) {
    const g = same();
    if (at && drawn) {
      const was = inView(at.doc - seen); if (!g || was && !inView(g.y)) hide(700, was); else { follow(g); check(); }
    }
    seen = scrollY; wait(); clearTimeout(looking); looking = setTimeout(check, 350);
  }
  function follow(g) {
    if (Math.abs(g.y + scrollY - at.doc) < .6) return; freeze(); at.doc = g.y + scrollY; pose(); box.style.transition = 'transform .26s cubic-bezier(.3,0,.2,1)'; put(); if (!still.matches) after(3000, act);
  }
  function check() {
    if (!at) return later(1200);
    const w = at.h * RATIO, p = places().find(p => p.key === at.key && p.h >= at.h && x >= p.a - 9 && x + w <= p.b + 9);
    if (!p) return hide(700); at.a = p.a; at.b = p.b; follow(p); wait();
  }
  // The boxes on his back are what is still open today, up to three.
  const load = n => loads.forEach((b, i) => b.classList.toggle('gone', i >= n));
  // A finished task is hay for him. It flies over from where it was ticked.
  function feed(from, party) {
    if (!at || still.matches) return; const foot = at.doc - scrollY; if (foot < at.h || foot > innerHeight + 1) return; freeze(); const w = at.h * RATIO, to = { x: x + w / 2, y: foot - at.h * .35 };
    turn.classList.toggle('left', from.x < to.x); pose('ear'); after(2e4, act);
    const n = document.createElement('i'), far = Math.hypot(to.x - from.x, to.y - from.y); n.className = 'wisp'; document.body.append(n);
    const mx = (from.x + to.x) / 2, my = Math.min(from.y, to.y) - 30 - far * .18;
    const go = n.animate([0, .2, .4, .6, .8, 1].map(t => ({ transform: `translate(${(1 - t) ** 2 * from.x + 2 * t * (1 - t) * mx + t * t * to.x}px, ${(1 - t) ** 2 * from.y + 2 * t * (1 - t) * my + t * t * to.y}px) rotate(${t * 400}deg) scale(${1 - t * .3})` })), { duration: Math.min(900, 420 + far * .6), easing: 'ease-in-out' });
    go.onfinish = go.oncancel = () => { n.remove(); if (!at) return; if (party) { pose('hop'); after(1900, eat); } else eat(); };
  }
  // Under the mouse he stops, flicks his ears once and looks at it. A click makes him jump. Only the place of the mouse is read, so the click still goes to what is behind him.
  const gaze = box.querySelector('.d-look');
  function over(e) {
    if (!at || still.matches) return null; const b = box.getBoundingClientRect(), k = b.width / 833, left = turn.classList.contains('left'), l = left ? 100 : 130;
    if (e.clientX < b.left + l * k || e.clientX > b.right - (230 - l) * k || e.clientY < b.top || e.clientY > b.bottom) return null;
    return { x: (left ? b.right - e.clientX : e.clientX - b.left) / k - 130 - 437, y: (e.clientY - b.top) / k - 20 - 342 }; // from between his eyes, in the units of the drawing
  }
  addEventListener('pointermove', e => {
    if (!at || e.pointerType !== 'mouse') return; const o = over(e);
    if (o) { const far = Math.max(120, Math.hypot(o.x, o.y)); gaze.style.transform = `translate(${o.x / far * 16}px, ${o.y / far * 14}px)`; }
    if (!!o === met) return; met = !!o; box.classList.toggle('met', met); if (met) { freeze(); clearTimeout(timer); pose('ear'); } else { gaze.style.transform = ''; idle(); }
  }, { passive: true });
  addEventListener('click', e => { if (over(e)) { freeze(); pose('jump'); after(800, () => (met ? pose() : idle())); } }, { capture: true, passive: true });
  addEventListener('scroll', () => { seen = scrollY; scrolled = now(); wait(); }, { passive: true });
  document.addEventListener('scroll', e => { if (e.target.classList?.contains('now') && at?.edge) look(); }, { capture: true, passive: true });
  addEventListener('resize', () => look(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { due = 0; clearTimeout(timer); clearTimeout(looking); } else { look(); if (at && !still.matches) after(3000, act); } });
  return { look, load, feed };
})();
