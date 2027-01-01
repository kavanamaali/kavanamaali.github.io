// Step 8: what opens when a cover is tapped (data/books.json). Each entry is one of his own posts, reels or stories,
// chosen by hand: first a page or a taste of the book, then what readers said. p = post, r = reel, s = story, then the id of its first picture.
//   node tools/8-books.mjs        Run it again after tools/6-data.mjs, or after changing the lists below.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const BOOKS = {
  1: { lead: 'page', first: ['p:17844582382929710'], readers: ['s:17972069783090055', 's:17966613476074141'] },
  2: { lead: 'page', first: ['p:17950050553868277'], readers: ['s:17997860797717347'] },
  3: { lead: 'page', first: ['p:17962145314587210'], readers: ['s:18052722058565164'] },
  4: { lead: 'taste', first: ['r:18036001222730483', 'r:17884226160012315'], readers: ['p:18030495364885627', 'p:18094531738735303', 's:18306092710081636', 's:17972593574836690', 's:17947785674783636'] },
  5: { lead: 'taste', first: ['r:17991274745525140', 'r:18013603928603248'], readers: ['p:18404097001108340', 'p:18067175002528589', 's:18038918795520684', 's:17844495765307413'] },
  6: { lead: 'taste', first: ['r:18068998487205432', 'r:17898457275267594'], readers: ['s:18149308471367558', 's:17887766967422091', 's:17855591274477715'] },
  7: { lead: 'taste', first: ['r:17971754412152722', 's:17899532409601027'], readers: ['s:17962844073039941', 's:17874434394471727', 's:18090996718788227'] },
  8: { lead: 'taste', first: ['r:17920804362243713', 'p:18036466187901547'], readers: ['p:17941457871402659', 'p:17982447585131111'] },
  9: { lead: 'soon', first: ['r:18056167096822555', 'r:18106911554056607', 'r:17987082527774016'], readers: [] },
};
const lists = { p: ['posts', 'post'], r: ['reels', 'reel'], s: ['stories', 'story'] }, rows = {};
for (const [k, [file]] of Object.entries(lists)) rows[k] = JSON.parse(fs.readFileSync(path.join(D, file + '.json'), 'utf8'));
const pick = ref => { const [k, id] = ref.split(':'), p = rows[k].find(r => r.m[0][0] === id); if (!p) throw new Error('Not in the archive: ' + ref); const o = { k: lists[k][1], d: p.d, m: p.m }; if (p.c) o.c = p.c; return o; };
const out = Object.fromEntries(Object.entries(BOOKS).map(([n, b]) => [n, { lead: b.lead, first: b.first.map(pick), readers: b.readers.map(pick) }]));
fs.writeFileSync(path.join(D, 'books.json'), JSON.stringify(out)); console.log('books.json', Object.keys(out).length, 'books,', Object.values(out).reduce((a, b) => a + b.first.length + b.readers.length, 0), 'entries,', (fs.statSync(path.join(D, 'books.json')).size / 1024).toFixed(1) + ' KB');
