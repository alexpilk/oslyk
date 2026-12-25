// Light or dark, chosen on this device. It runs before the page is drawn, so that the other one never flashes by.
const Theme = {
  get() { try { const t = localStorage.getItem('tasks.theme'); return t === 'light' || t === 'dark' ? t : ''; } catch { return ''; } },
  set(t) { try { if (t) localStorage.setItem('tasks.theme', t); else localStorage.removeItem('tasks.theme'); } catch {} Theme.apply(t); },
  apply(t) {
    if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
    for (const m of document.querySelectorAll('meta[name=theme-color]')) m.content = (t || m.dataset.for) === 'dark' ? '#22272b' : '#ffcb3d'; // the bar of the phone or the window
  }
};
Theme.apply(Theme.get());
