// Tap a cover and the book opens: a page or a taste of it first, then what readers said.
// Everything shown is one of his own posts, reels or stories, listed in tools/8-books.mjs.
import { $, el, tile, full } from './common.js';
const LEAD = { page: ['ఒక పేజీ', 'Read a page'], taste: ['నా మాటల్లో', 'In my words'], soon: ['ఇప్పటివరకు', 'Glimpses so far'] };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let data, dlg, flip, from = null, pushed = false;
const load = () => data ||= fetch('data/books.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(d => { for (const b of Object.values(d)) for (const p of [...b.first, ...b.readers]) { p.kind = p.k; p.id = p.m[0][0]; } return d; });
const clip = s => { s = (s || '').split(/\s#[\p{L}\p{N}_]/u)[0].trim(); if (s.length < 330) return s; const t = s.slice(0, 320); return t.slice(0, Math.max(t.lastIndexOf(' '), 200)) + '…'; };

// The panel starts as the cover itself, then turns over and grows into the open book. Closing plays it backwards.
const fly = back => {
  if (calm || !from) return Promise.resolve();
  const a = from.getBoundingClientRect(), b = flip.getBoundingClientRect(); if (!a.width || !b.width) return Promise.resolve();
  const start = { transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width},${a.height / b.height}) rotateY(180deg)` }, end = { transform: 'translate(0,0) scale(1,1) rotateY(0deg)' };
  return flip.animate(back ? [end, start] : [start, end], { duration: back ? 420 : 700, easing: 'cubic-bezier(.3,.7,.2,1)' }).finished.catch(() => {});
};
const shut = async () => { if (!dlg?.open) return; await fly(true); if (from) from.style.visibility = ''; from = null; dlg.close(); }; // the cover is back before the panel closes, so focus can return to it
const close = () => { if (pushed) { pushed = false; history.back(); } else { history.replaceState(history.state, '', location.pathname + location.search); shut(); } };

function build() {
  dlg = el('dialog', { className: 'bk' }); dlg.setAttribute('aria-label', 'Inside the book');
  dlg.innerHTML = '<div class="bk-flip"><div class="bk-back"><img alt=""></div><article class="bk-page" tabindex="-1"></article></div>';
  document.body.append(dlg); flip = $('.bk-flip', dlg);
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  addEventListener('popstate', () => { if (dlg.open && !location.hash.startsWith('#book=') && !location.hash.startsWith('#p=')) { pushed = false; shut(); } });
}

export async function openBook(n, { view, show, animate = true }) {
  const all = await load(), b = all[n], sec = document.querySelector(`.chapter [data-book="${n}"]`)?.closest('.chapter'); if (!b || !sec) return;
  if (!dlg) build();
  const items = [...b.first, ...b.readers], open = p => { show(items); view.open(p); }, page = $('.bk-page', dlg), cover = sec.querySelector('.cover img');
  const head = (te, en) => el('h3', {}, te, ' ', el('small', { lang: 'en', textContent: en }));
  const leaf = p => { // a photo is shown whole, so a page can be read here; a video keeps its own tile
    const f = el('figure', { className: 'bk-leaf' }), photos = p.m.filter(m => m[1] !== 1);
    if (photos.length === p.m.length) f.append(el('div', { className: 'bk-strip' + (photos.length > 1 ? ' many' : '') }, ...photos.map(m => { const a = el('a', { href: '#p=' + p.id, onclick: e => { e.preventDefault(); open(p); } }); a.append(el('img', { loading: 'lazy', decoding: 'async', src: full(p, m), width: m[2], height: m[3], alt: (p.c || '').slice(0, 110) })); return a; })));
    else { f.classList.add('film'); f.append(tile(p, open)); }
    if (p.c) f.append(el('figcaption', { textContent: clip(p.c) })); return f;
  };
  const bar = el('header', { className: 'bk-head' }, el('span', { className: 'km', textContent: n }),
    el('div', {}, el('h2', { textContent: sec.querySelector('.stone h2').textContent }), el('p', { lang: 'en', textContent: sec.querySelector('.facts').firstChild.textContent + ' · ' + sec.querySelector('.year').textContent })),
    el('button', { type: 'button', className: 'bk-x', lang: 'en', textContent: 'Close', onclick: close }));
  bar.style.background = sec.dataset.sky; bar.style.color = sec.dataset.ink;
  const foot = el('footer', { className: 'bk-foot' }); for (const a of [sec.querySelector('.cover .amazon'), sec.querySelector('a.more')]) if (a) foot.append(a.cloneNode(true));
  page.replaceChildren(bar, el('section', {}, head(...LEAD[b.lead]), el('div', { className: 'bk-first' }, ...b.first.map(leaf))),
    ...(b.readers.length ? [el('section', {}, head('పాఠకుల స్పందన', 'What readers say'), el('div', { className: 'bk-readers' }, ...b.readers.map(p => tile(p, open))))] : []), foot);
  page.scrollTop = 0; $('.bk-back', dlg).style.background = sec.dataset.sky; const back = $('.bk-back img', dlg); back.hidden = !cover; if (cover) back.src = cover.currentSrc || cover.src;
  if (from) from.style.visibility = ''; from = sec.querySelector('.open');
  if (!dlg.open) { dlg.showModal(); if (animate) { history.pushState({ book: n }, '', '#book=' + n); pushed = true; } }
  page.focus({ preventScroll: true }); if (animate && from) { from.style.visibility = 'hidden'; await fly(false); }
}
