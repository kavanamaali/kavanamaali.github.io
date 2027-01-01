// Posts, reels and stories pages: search, year filter, and a grid that loads as you scroll.
import { $, el, chrome, load, tile, viewer, month, masonry, columns } from './common.js';
chrome();
const name = document.body.dataset.archive, wrap = $('#grid'), status = $('#status'), input = $('#q'), bar = $('#years'), params = new URLSearchParams(location.search);
let all = [], list = [], year = params.get('y') || '', n = 0, add = null, section = null, last = '';
const view = viewer(() => list), BATCH = name === 'stories' ? 120 : 48;
const fold = s => s.normalize('NFC').toLowerCase().replace(/[\u200b-\u200d]/g, '');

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
  n = 0; last = ''; wrap.replaceChildren(); if (name === 'posts') add = masonry(wrap);
  const word = { posts: 'posts', reels: 'videos', stories: 'stories' }[name];
  status.textContent = list.length ? `${list.length.toLocaleString('en-IN')} ${word}` : `Nothing matches${q ? ` “${input.value.trim()}”` : ''}. Try a shorter word, or choose All.`;
  bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.y === year));
  const u = new URLSearchParams(); if (input.value.trim()) u.set('q', input.value.trim()); if (year) u.set('y', year);
  history.replaceState(history.state, '', location.pathname + (u.size ? '?' + u : '') + location.hash); top();
}
try {
  all = await load(name); input.value = params.get('q') || '';
  bar.append(...['', ...new Set(all.map(p => p.d.slice(0, 4)))].map(y => el('button', { type: 'button', textContent: y || 'All', onclick() { year = y; render(); if (scrollY > bar.parentElement.offsetTop) scrollTo({ top: bar.parentElement.offsetTop, behavior: 'instant' }); } })));
  [...bar.children].forEach(b => b.dataset.y = b.textContent === 'All' ? '' : b.textContent);
  render(); view.fromHash(all);
} catch (e) { console.error(e); status.textContent = 'The archive could not be loaded. If you opened this file directly, start the local server described in the README.'; }
let t; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 200); });
let c = columns(); addEventListener('resize', () => { if (name === 'posts' && columns() !== c) { c = columns(); render(); } });
