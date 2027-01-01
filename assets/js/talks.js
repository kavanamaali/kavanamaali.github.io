// His YouTube videos: one player, and cards that load into it. YouTube is contacted only when someone presses play.
import { $, el, longDate, clock } from './common.js';
const watch = id => 'https://www.youtube.com/watch?v=' + id;
export const loadVideos = () => fetch('data/videos.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.2v15.6a1 1 0 0 0 1.5.87l13-7.8a1 1 0 0 0 0-1.74l-13-7.8A1 1 0 0 0 7 4.2z"/></svg>';

export function player(box) {
  const screen = el('div', { className: 'screen' }), info = el('div', { className: 'sign' }), inner = el('div'); info.append(inner); box.append(screen, info);
  const play = v => {
    const f = el('iframe', { title: `${v.t}, ${v.by}`, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin' });
    f.src = `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&playsinline=1&rel=0`; screen.replaceChildren(f);
  };
  return { show(v, start) {
    if (start) play(v); else {
      const b = el('button', { type: 'button', className: 'poster', ariaLabel: `Play ${v.en}`, onclick: () => { play(v); screen.firstChild.focus(); } });
      b.append(el('img', { loading: 'lazy', decoding: 'async', src: `assets/yt/${v.id}.webp`, width: 1280, height: 720, alt: '' }), el('span', { className: 'go', innerHTML: PLAY })); screen.replaceChildren(b);
    }
    inner.replaceChildren(el('h3', { textContent: v.t }), el('p', { className: 'by', textContent: v.by }), el('p', { className: 'en', lang: 'en', textContent: v.en }),
      el('p', { className: 'when', textContent: `${longDate(v.d)} · ${clock(v.s)}` }), el('a', { href: watch(v.id), rel: 'noopener', lang: 'en', textContent: 'Watch on YouTube' }));
    document.querySelectorAll('.talk').forEach(a => a.toggleAttribute('aria-current', a.dataset.id === v.id));
  } };
}

export function card(v, open) { // a real link, so it still works in a new tab
  const a = el('a', { className: 'talk', href: watch(v.id), rel: 'noopener' }); a.dataset.id = v.id;
  a.append(el('img', { loading: 'lazy', decoding: 'async', src: `assets/yt/${v.id}-s.webp`, width: 560, height: 315, alt: '' }),
    el('b', { textContent: v.t }), el('span', { textContent: v.by }), el('small', { textContent: (v.n ? `పుస్తకం ${v.n} · ` : '') + clock(v.s) }));
  a.onclick = e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); open(v); };
  return a;
}
