// Shared by every page: navigation, footer, media paths, tiles and the full-screen viewer.
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const PAGES = [['index.html#books', 'పుస్తకాలు', 'Books'], ['index.html#rides', 'ప్రయాణాలు', 'Rides'], ['journal.html', 'రాతలు', 'Posts'], ['videos.html', 'సంభాషణలు', 'Videos'], ['reels.html', 'మాటలు', 'Reels'], ['stories.html', 'క్షణాలు', 'Stories'], ['index.html#about', 'నేను', 'About']];
const here = location.pathname.split('/').pop() || 'index.html';

export function chrome() {
  const links = PAGES.map(([h, te, en]) => `<a href="${h}" ${h === here ? 'aria-current="page"' : ''}>${te}<small lang="en">${en}</small></a>`).join('');
  $('[data-nav]').outerHTML = `<header class="nav"><a class="brand" href="index.html" aria-label="Kavanamaali, home"><span>కవనమాలి</span></a>
    <nav class="nav-links" lang="en" aria-label="Main">${PAGES.map(([h, , en]) => `<a href="${h}" ${h === here ? 'aria-current="page"' : ''}>${en}</a>`).join('')}</nav>
    <button class="nav-open" lang="en" aria-haspopup="dialog">Menu</button></header>
    <dialog class="menu" aria-label="Menu"><button lang="en">Close</button><nav>${links}</nav></dialog>`;
  const menu = $('.menu'); $('.nav-open').onclick = () => menu.showModal();
  menu.onclick = e => { if (e.target.closest('button,a')) menu.close(); };
  $('[data-foot]').outerHTML = `<footer class="foot"><p class="begin">ఇది ఆరంభం మాత్రమే</p><p class="sig">ఇట్లు<br>మీ కవనమాలి</p>
    <nav lang="en" aria-label="Footer">${PAGES.map(([h, , en]) => `<a href="${h}">${en}</a>`).join('')}<a href="https://www.instagram.com/kavanamaali/" rel="me noopener">Instagram</a><a href="https://www.youtube.com/@kavanamaali" rel="me noopener">YouTube</a></nav></footer>`;
  let was = scrollY; const bar = $('.nav');
  const mark = () => { const y = scrollY; document.body.classList.toggle('scrolled', y > innerHeight * 0.6); if (Math.abs(y - was) > 8) { bar.classList.toggle('away', y > was && y > 120); was = y; } }; mark();
  bar.addEventListener('focusin', () => bar.classList.remove('away')); addEventListener('scroll', mark, { passive: true });
}

// Media paths mirror tools/paths.mjs. An entry is [id, type, width, height, seconds?, hasCaptions?, partLengths?].
// Type 0 is a photo, 1 a video, 2 a photo with its own sound file. A talk too long for one file comes in parts: id-1, id-2 and so on.
let split = '2025-07-01', reelSplit = '2025-01-01';
const kindOf = { posts: 'post', reels: 'reel', stories: 'story' };
const get = f => fetch(`data/${f}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
const ready = (rows, name) => { rows.forEach(r => { r.kind = kindOf[name]; r.id = r.m[0][0]; }); return rows; };
export async function load(name) {
  const [rows, cfg] = await Promise.all([get(name), get('config')]);
  split = cfg.storySplit; reelSplit = cfg.reelSplit; return ready(rows, name);
}
// The home page shows only the newest few, so it reads a small file instead of the full lists.
export async function loadHome() {
  const h = await get('home'); split = h.storySplit; reelSplit = h.reelSplit; ready(h.posts, 'posts'); ready(h.reels, 'reels'); return h;
}
const dir = p => `${p.d < split ? 'stories-1' : 'stories-2'}/${p.d.slice(0, 7)}/`;
export const full = (p, m) => {
  const video = m[1] === 1, y = p.d.slice(0, 4);
  return (p.kind === 'story' ? dir(p) : p.kind === 'reel' && p.d >= reelSplit ? `reels-1/${y}/` : `media/${video ? 'videos' : 'photos'}/${y}/`) + m[0] + (video ? '.mp4' : '.avif');
};
const sound = (p, m) => full(p, m).replace(/avif$/, 'm4a');
export const thumb = (p, m) => p.kind === 'story' ? `${dir(p)}thumbs/${m[0]}.webp` : `media/thumbs/${p.d.slice(0, 4)}/${m[0]}.webp`;

const fmt = new Intl.DateTimeFormat('te-IN', { day: 'numeric', month: 'long', year: 'numeric' }), fmtM = new Intl.DateTimeFormat('te-IN', { month: 'long', year: 'numeric' });
const day = d => new Date(d.slice(0, 10) + 'T12:00');
export const longDate = d => fmt.format(day(d));
export const month = d => fmtM.format(day(d));
export const clock = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };

export function tile(p, open) {
  const m = p.m[0], a = el('a', { className: 'tile', href: '#p=' + p.id });
  a.append(el('img', { loading: 'lazy', decoding: 'async', src: thumb(p, m), width: m[2], height: m[3], alt: (p.c || fmt.format(day(p.d))).slice(0, 110) }));
  const tag = p.m.length > 1 ? `${p.m.length} పేజీలు` : m[1] && m[4] ? (m[1] === 2 ? '♪ ' : '') + clock(m[4]) : ''; if (tag) a.append(el('span', { className: 'tag', textContent: tag }));
  a.onclick = e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); open(p); };
  return a;
}

// Columns that keep every picture whole: each new tile goes to the shortest column.
export const columns = () => innerWidth < 560 ? 2 : innerWidth < 900 ? 3 : innerWidth < 1300 ? 4 : 5;
export function masonry(box) {
  const h = Array(columns()).fill(0), cols = el('div', { className: 'cols' }, ...h.map(() => el('div'))); box.replaceChildren(cols);
  return (p, node) => { const i = h.indexOf(Math.min(...h)); cols.children[i].append(node); h[i] += p.m[0][3] / p.m[0][2] + .05; };
}

// Full-screen viewer. list is a function so it always follows the current filter.
export function viewer(list) {
  const arrow = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  $('[data-viewer]').outerHTML = `<dialog class="viewer" aria-label="Viewer"><div class="v-media"><div class="v-track" tabindex="-1"></div><span class="v-count"></span>
    <button class="v-arrow l" aria-label="Previous">${arrow('M15 5l-7 7 7 7')}</button><button class="v-arrow r" aria-label="Next">${arrow('M9 5l7 7-7 7')}</button></div>
    <div class="v-side"><div class="v-bar" lang="en"><button class="pv">Newer</button><button class="nx">Older</button><button class="x">Close</button></div><div class="v-text"><time></time><div class="v-cap"></div></div></div></dialog>`;
  const v = $('.viewer'), track = $('.v-track', v), count = $('.v-count', v), L = $('.v-arrow.l', v), R = $('.v-arrow.r', v), pv = $('.pv', v), nx = $('.nx', v), cap = $('.v-cap', v);
  let cur = null, at = 0, pushed = false;
  const nav = d => { const a = list(), i = a.indexOf(cur); return i < 0 ? null : a[i + d]; };
  const playing = () => track.children[at]?.querySelector('video,audio');
  const sync = () => {
    const n = cur.m.length; count.textContent = n > 1 ? `${at + 1} / ${n}` : ''; count.hidden = n < 2;
    const story = cur.kind === 'story'; L.hidden = at === 0 && !(story && nav(-1)); R.hidden = at === n - 1 && !(story && nav(1));
    track.querySelectorAll('video,audio').forEach(x => x !== playing() && x.pause()); playing()?.play().catch(() => {});
  };
  const slide = (p, m, i) => {
    const s = el('div', { className: 'v-slide' });
    const fail = () => s.replaceChildren(el('p', { lang: 'en', textContent: 'This one could not be loaded. Check your connection and try again.' }));
    if (m[1] === 1) {
      const lens = m[6], src = k => lens ? full(p, m).replace(/\.mp4$/, `-${k + 1}.mp4`) : full(p, m), vtt = k => `media/captions/${m[0]}${lens ? '-' + (k + 1) : ''}.vtt`;
      const x = el('video', { controls: true, playsInline: true, preload: i ? 'none' : 'metadata', poster: thumb(p, m), src: src(0) }), cc = m[5] && el('track', { kind: 'captions', label: 'Auto captions', src: vtt(0) });
      if (cc) x.append(cc);
      x.onerror = fail; if (p.kind === 'story') x.onended = () => step(1); s.append(x);
      if (lens) { // one talk, several files: the next part starts by itself, and the buttons jump straight to a part
        const part = k => { const rate = x.playbackRate; x.src = src(k); if (cc) cc.src = vtt(k); x.playbackRate = rate; bar.childNodes.forEach((b, j) => b.setAttribute('aria-current', j === k)); x.play().catch(() => {}); now = k; };
        let now = 0, t = 0; const bar = el('div', { className: 'v-parts' }, ...lens.map((n, k) => { const b = el('button', { onclick: () => part(k) }, `భాగం ${k + 1} `, el('small', { textContent: clock(t) })); t += n; return b; }));
        bar.firstChild.setAttribute('aria-current', true); x.onended = () => now + 1 < lens.length && part(now + 1); s.classList.add('with-parts'); s.append(bar);
      }
    } else s.append(el('img', { src: full(p, m), loading: i ? 'lazy' : 'eager', decoding: 'async', alt: (p.c || '').slice(0, 140), onerror: fail }));
    if (m[1] === 2) { // the picture stays up even if its sound cannot play
      const x = el('audio', { controls: true, preload: i ? 'none' : 'metadata', src: sound(p, m) }); x.onerror = () => x.remove();
      if (p.kind === 'story') x.onended = () => step(1); s.classList.add('with-sound'); s.append(x);
    }
    return s;
  };
  const show = p => {
    cur = p; at = 0; track.replaceChildren(...p.m.map((m, i) => slide(p, m, i))); track.scrollLeft = 0; v.scrollTop = 0; $('.v-text', v).scrollTop = 0;
    $('time', v).textContent = fmt.format(day(p.d)); $('time', v).dateTime = p.d; cap.replaceChildren();
    // Build links from text nodes so captions can never inject markup.
    for (const t of (p.c || '').split(/(https?:\/\/[^\s<>]+|@[A-Za-z0-9_.]*[A-Za-z0-9_]|#[\p{L}\p{M}\p{N}_]+)/u)) {
      if (/^https?:/.test(t)) cap.append(el('a', { href: t, rel: 'noopener', textContent: t }));
      else if (/^@\w/.test(t)) cap.append(el('a', { href: 'https://www.instagram.com/' + t.slice(1) + '/', rel: 'noopener', textContent: t }));
      else if (/^#./.test(t) && p.kind === 'post') cap.append(el('a', { href: 'journal.html?q=' + encodeURIComponent(t), textContent: t })); else cap.append(t);
    }
    pv.disabled = !nav(-1); nx.disabled = !nav(1); sync();
  };
  const go = p => { if (p) { history.replaceState(history.state, '', '#p=' + p.id); show(p); } };
  const step = d => { if (track.children[at + d]) track.scrollTo({ left: (at + d) * track.clientWidth, behavior: 'smooth' }); else if (cur.kind === 'story') go(nav(d)); };
  const shut = () => { if (v.open) v.close(); track.replaceChildren(); cur = null; document.documentElement.style.overflow = ''; };
  const open = p => { if (!v.open) { history.pushState({ v: 1 }, '', '#p=' + p.id); pushed = true; v.showModal(); document.documentElement.style.overflow = 'hidden'; } show(p); };
  const close = () => { if (pushed) { pushed = false; history.back(); } else history.replaceState(null, '', location.pathname + location.search); shut(); };
  track.addEventListener('scroll', () => { const i = Math.round(track.scrollLeft / track.clientWidth); if (cur && i !== at && track.children[i]) { at = i; sync(); } }, { passive: true });
  L.onclick = () => step(-1); R.onclick = () => step(1); pv.onclick = () => go(nav(-1)); nx.onclick = () => go(nav(1)); $('.x', v).onclick = close;
  v.addEventListener('cancel', e => { e.preventDefault(); close(); });
  v.addEventListener('keydown', e => { if (/VIDEO|AUDIO/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else return; e.preventDefault(); });
  addEventListener('popstate', () => { pushed = false; const id = location.hash.slice(3), p = id && list().find(x => x.id === id); if (p) { if (!v.open) v.showModal(); show(p); } else shut(); });
  return { open, fromHash(all) { const id = location.hash.startsWith('#p=') && location.hash.slice(3), p = id && all.find(x => x.id === id); if (p) { v.showModal(); document.documentElement.style.overflow = 'hidden'; show(p); } } };
}
export { $, el };
