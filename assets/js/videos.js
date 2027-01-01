// Videos page: the player on top, then every long video in groups. #v=ID opens one directly.
import { $, el, chrome } from './common.js';
import { loadVideos, player, card } from './talks.js';
chrome();
const GROUPS = [
  ['talk', 'రచయితలతో సంభాషణలు', 'Conversations with Telugu writers and translators about their books.'],
  ['behind', 'పుస్తకాల మధ్య, కాగితాల వెనుక', 'Longer episodes: Between the Books, on his own work, and Kagitala Venuka Jeevitalu, on the lives behind the pages.'],
  ['think', 'ఆలోచనలు', 'Kavanamaali thinking aloud, as a reader.'],
  ['intro', 'కవనమాలి పరిచయాలు', 'Short introductions to books he would like you to read, numbered as he numbered them.'],
];
try {
  const all = await loadVideos(), box = $('#stage'), p = player(box);
  const byHash = () => all.find(v => v.id === location.hash.replace('#v=', ''));
  const open = v => { p.show(v, true); history.replaceState(null, '', '#v=' + v.id); box.scrollIntoView({ block: 'start' }); };
  for (const [g, te, en] of GROUPS) {
    const some = all.filter(v => v.g === g); if (!some.length) continue;
    if (g === 'intro') some.sort((a, b) => (b.n || 0) - (a.n || 0));
    $('#groups').append(el('section', { className: 'talk-group g-' + g }, el('h2', { textContent: te }), el('p', { lang: 'en', textContent: en }), el('div', { className: 'talks' }, ...some.map(v => card(v, open)))));
  }
  p.show(byHash() || all[0]); addEventListener('hashchange', () => { const v = byHash(); if (v) p.show(v); });
} catch (e) { console.error(e); $('#groups').append(el('p', { lang: 'en', textContent: 'The video list could not be loaded. All of them are on his YouTube channel, linked above.' })); }
