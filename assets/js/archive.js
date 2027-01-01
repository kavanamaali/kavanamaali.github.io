// Posts, reels and stories pages: search, year filter, and a grid that loads as you scroll.
import { $, el, chrome, load, tile, viewer, month, masonry, columns } from './common.js';
chrome();
const name = document.body.dataset.archive, wrap = $('#grid'), status = $('#status'), input = $('#q'), bar = $('#years'), params = new URLSearchParams(location.search);
let all = [], list = [], year = params.get('y') || '', on = '', n = 0, add = null, section = null, last = '';
const view = viewer(() => list), BATCH = name === 'stories' ? 120 : 48;
const fold = s => s.normalize('NFC').toLowerCase().replace(/[\u200b-\u200d]/g, '');

// "On this day": the same date in every year. A date is kept as MM-DD; 2024 is used only because it has a 29 February.
const md = d => d.slice(5, 10), stamp = k => new Date(`2024-${k}T12:00`), dayName = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' }), nameOf = k => dayName.format(stamp(k));
const apart = (a, b) => { const d = Math.abs(stamp(a) - stamp(b)) / 864e5; return Math.min(d, 366 - d); };
const todayKey = () => { const d = new Date(); return String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

function more() {
  const next = list.slice(n, n + BATCH); n += next.length;
  for (const p of next) {
    const t = tile(p, view.open);
    if (name === 'posts') { add(p, t); continue; }
    const k = name === 'stories' ? p.d.slice(0, 7) : 'all';
    if (k !== last) { last = k; if (name === 'stories') wrap.append(el('h2', { className: 'month', textContent: month(p.d) })); section = el('div', { className: 'even' }); wrap.append(section); }
    section.append(t);
  }
  return next.length;
}
const end = $('#end'), near = () => end.getBoundingClientRect().top < innerHeight + 1400;
const top = () => { while (near() && more()); };
new IntersectionObserver(top, { rootMargin: '1400px' }).observe(end);

function render() {
  const q = fold(input.value.trim()); list = all.filter(p => (!year || p.d.startsWith(year)) && (!q || fold(p.c || '').includes(q)));
  let lead = '';
  if (on && list.length) { // nothing on this date? then the nearest date that has something
    const days = [...new Set(list.map(p => md(p.d)))], k = days.includes(on) ? on : days.reduce((a, b) => apart(b, on) < apart(a, on) ? b : a);
    lead = k === on ? `On ${nameOf(on)}: ` : `Nothing on ${nameOf(on)}. The closest day is ${nameOf(k)}: `; list = list.filter(p => md(p.d) === k);
  }
  n = 0; last = ''; wrap.replaceChildren(); if (name === 'posts') add = masonry(wrap);
  const word = { posts: ['post', 'posts'], reels: ['video', 'videos'], stories: ['story', 'stories'] }[name][list.length === 1 ? 0 : 1];
  status.textContent = list.length ? `${lead}${list.length.toLocaleString('en-IN')} ${word}${on ? ', across the years' : ''}` : `Nothing matches${q ? ` “${input.value.trim()}”` : ''}. Try a shorter word, or choose All.`;
  bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.y === year)); $('#today')?.setAttribute('aria-pressed', !!on);
  const u = new URLSearchParams(); if (input.value.trim()) u.set('q', input.value.trim()); if (year) u.set('y', year); if (on) u.set('on', 'today');
  history.replaceState(history.state, '', location.pathname + (u.size ? '?' + u : '') + location.hash); top();
}
try {
  all = await load(name); input.value = params.get('q') || ''; if (params.get('on')) on = todayKey();
  bar.append(...['', ...new Set(all.map(p => p.d.slice(0, 4)))].map(y => el('button', { type: 'button', textContent: y || 'All', onclick() { year = y; render(); if (scrollY > bar.parentElement.offsetTop) scrollTo({ top: bar.parentElement.offsetTop, behavior: 'instant' }); } })));
  [...bar.children].forEach(b => b.dataset.y = b.textContent === 'All' ? '' : b.textContent);
  render(); view.fromHash(all);
  const lucky = () => { const a = list.length ? list : all; if (a.length) view.open(a[Math.floor(Math.random() * a.length)]); };
  $('#surprise')?.addEventListener('click', lucky); $('#today')?.addEventListener('click', () => { on = on ? '' : todayKey(); render(); });
  if (params.get('pick') === 'random' && !location.hash) lucky();
} catch (e) { console.error(e); status.textContent = 'The archive could not be loaded. If you opened this file directly, start the local server described in the README.'; }
let t; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 200); });
let c = columns(); addEventListener('resize', () => { if (name === 'posts' && columns() !== c) { c = columns(); render(); } });
