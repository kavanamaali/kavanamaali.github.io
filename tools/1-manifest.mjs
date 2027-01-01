// Step 1: read the Instagram export and write .cache/manifest.json, a list of everything published.
//   node tools/1-manifest.mjs
// Posts he archived or deleted are left out on purpose. Set INCLUDE_ARCHIVED=1 to add the archived ones.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse, els, text, has, findAll } from './html.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIRS = fs.readdirSync(ROOT, { withFileTypes: true })
  .filter(d => d.isDirectory() && d.name.startsWith('instagram-')).map(d => path.join(ROOT, d.name));
const LIST = 'your_instagram_activity/media';
const LISTDIR = DIRS.map(d => path.join(d, LIST)).find(p => fs.existsSync(path.join(p, 'posts_1.html')));
const locate = rel => DIRS.map(d => path.join(d, rel)).find(p => fs.existsSync(p));
const items = f => els(parse(fs.readFileSync(path.join(LISTDIR, f), 'utf8')));
const isMedia = n => (n.tag === 'img' || n.tag === 'video') && n.attrs.src;
const md5 = f => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');

const MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
// The export prints local time without a zone, so keep it as a plain wall-clock string.
const stamp = s => {
  const m = s.match(/(\w{3}) (\d{1,2}), (\d{4}) (\d{1,2}):(\d\d) (am|pm)/i);
  if (!m) throw new Error('Unreadable date: ' + s);
  const h = (+m[4] % 12) + (m[6].toLowerCase() === 'pm' ? 12 : 0), p = n => String(n).padStart(2, '0');
  return `${m[3]}-${p(MON[m[1]] + 1)}-${p(m[2])}T${p(h)}:${m[5]}`;
};
// Old order numbers shouldn't live on in a searchable archive.
let redacted = 0;
const clean = s => s.replace(/\r/g, '').replace(/(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, () => (redacted++, '[number removed]')).trim();

function read(file, kind) {
  return items(file).map(it => {
    const media = [...new Map(findAll(it, isMedia).map(n => [n.attrs.src, n])).values()].map(n => {
      const src = n.attrs.src;
      return { id: path.basename(src).replace(/\.\w+$/, ''), src, type: n.tag === 'video' ? 'video' : 'image' };
    });
    const h = els(it).find(n => n.tag === 'h2');
    const srt = findAll(it, n => n.tag === 'a' && /\.srt$/.test(n.attrs.href || '')).map(n => n.attrs.href)[0];
    if (srt && media[0]) media[0].srt = srt;
    const likes = text(it).match(/Likes(\d+)/)?.[1];
    return { kind, date: stamp(text(els(it).find(k => has(k, '_a6-o')))), caption: h ? clean(text(h)) : '', likes: likes ? +likes : undefined, media };
  }).filter(p => p.media.length);
}

const out = [
  ...read('posts_1.html', 'post'), ...read('reels.html', 'reel'), ...read('igtv_videos.html', 'igtv'),
  ...read('archived_live_videos.html', 'live'), ...read('stories.html', 'story'), ...read('profile_photos.html', 'profile'),
  ...(process.env.INCLUDE_ARCHIVED ? read('archived_posts.html', 'post') : []),
];

// posts.html lists an extra cover file for each carousel. Nearly all are byte copies of slide 1; keep the rest.
const owner = new Map(); out.forEach(p => p.media.forEach(m => owner.set(m.src, p)));
let covers = 0, kept = 0;
for (const it of items('posts.html')) {
  const srcs = findAll(it, isMedia).map(n => n.attrs.src), cover = srcs[0];
  const post = srcs.slice(1).map(s => owner.get(s)).find(Boolean);
  if (owner.has(cover) || !post) continue;
  covers++;
  const sum = md5(locate(cover));
  if (post.media.some(m => md5(locate(m.src)) === sum)) continue;
  kept++; post.media.unshift({ id: path.basename(cover).replace(/\.\w+$/, ''), src: cover, type: /\.mp4$/.test(cover) ? 'video' : 'image' });
}

for (const p of out) for (const m of p.media) { m.file = locate(m.src); if (!m.file) throw new Error('Missing ' + m.src); m.bytes = fs.statSync(m.file).size; }
out.sort((a, b) => b.date.localeCompare(a.date));
fs.mkdirSync(path.join(ROOT, '.cache'), { recursive: true });
fs.writeFileSync(path.join(ROOT, '.cache/manifest.json'), JSON.stringify(out));

const t = {};
for (const p of out) { const k = (t[p.kind] ??= { items: 0, images: 0, videos: 0, MB: 0 }); k.items++; for (const m of p.media) { k[m.type + 's']++; k.MB += m.bytes / 1e6; } }
for (const k in t) t[k].MB = Math.round(t[k].MB);
console.table(t);
console.log({ carouselCovers: covers, coversKept: kept, phoneNumbersRemoved: redacted, subtitles: out.flatMap(p => p.media).filter(m => m.srt).length });
