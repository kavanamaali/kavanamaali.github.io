import { $, chrome, loadHome, tile, viewer, masonry, columns } from './common.js';
import { drawRides } from './rides.js';
import { loadVideos, player, card } from './talks.js';
chrome(); drawRides();

// Latest posts and reels
let shown = []; const view = viewer(() => shown);
const home = loadHome(); // one small file with the newest posts and reels, and the totals
const fill = async (name, box) => {
  const h = await home, some = h[name], node = $(box), make = p => tile(p, x => { shown = some; view.open(x); });
  if (name === 'posts') { const lay = () => { const add = masonry(node); some.forEach(p => add(p, make(p))); }; lay(); let c = columns(); addEventListener('resize', () => { if (columns() !== c) { c = columns(); lay(); } }); }
  else node.append(...some.map(make));
  document.querySelectorAll(`[data-count=${name}]`).forEach(n => n.textContent = h.counts[name].toLocaleString('en-IN'));
};
fill('posts', '#latest').catch(() => $('#notebook').classList.add('empty'));
fill('reels', '#reelstrip').catch(() => $('#watch').classList.add('empty'));

// A cover, or the button on its milestone card, opens the book: a page or a taste of it, and what readers said.
const book = async (n, animate) => { try { const { openBook } = await import('./books.js'); await openBook(n, { view, show: a => { shown = a; }, animate }); } catch (e) { console.error(e); } };
document.addEventListener('click', e => { const b = e.target.closest('[data-book]'); if (b) book(b.dataset.book, true); });
const linked = () => { if (location.hash.startsWith('#book=') && !document.querySelector('.bk[open]')) book(location.hash.slice(6), false); };
linked(); addEventListener('hashchange', linked); // a link to a book, or Forward after closing one

loadVideos().then(all => {
  const p = player($('#stage')), open = v => { p.show(v, true); $('#stage').scrollIntoView({ block: 'center' }); };
  $('#talklist').append(...all.slice(0, 5).map(v => card(v, open))); p.show(all[0]); $('[data-count=videos]').textContent = all.length;
}).catch(() => $('#talks').classList.add('empty'));

// The road
const chapters = [...document.querySelectorAll('.chapter')], still = matchMedia('(prefers-reduced-motion:reduce)').matches;
chapters.forEach(c => { c.style.setProperty('--sky', c.dataset.sky); c.style.setProperty('--on', c.dataset.ink); });
const where = () => { // 0 at the hero, 1 at the first book, and so on, by which section sits mid-screen
  const mid = innerHeight / 2, c = chapters.map(x => { const r = x.getBoundingClientRect(); return (r.top + r.bottom) / 2; });
  if (c[0] >= mid) return 0;
  for (let i = 1; i < c.length; i++) if (c[i] >= mid) return i - 1 + (mid - c[i - 1]) / (c[i] - c[i - 1]);
  return c.length - 1;
};
try {
  await Promise.race([Promise.all([document.fonts.load('40px "Tiro Telugu"', 'క'), document.fonts.load('800 40px "Anek Telugu"', 'కA')]), new Promise(r => setTimeout(r, 2500))]);
  const { createWorld } = await import('./world.js');
  // Once the page is up, fetch every cover, so none is missing when someone scrolls fast.
  const ahead = () => document.querySelectorAll('.cover img').forEach(i => { i.loading = 'eager'; }); if (document.readyState === 'complete') ahead(); else addEventListener('load', ahead, { once: true });
  const world = createWorld($('#world'), chapters.map(c => ({ sky: c.dataset.sky, ink: c.dataset.ink, sun: c.dataset.sun, title: c.querySelector('.stone h2')?.textContent.trim(), year: c.querySelector('.year')?.textContent })), { still });
  world.jump(where()); addEventListener('scroll', () => world.go(where()), { passive: true });
} catch (e) { console.warn('3D road unavailable, using flat colours', e); document.body.classList.add('no-world'); }
