// Step 7: refresh the list of long videos on his YouTube channel (data/videos.json) and keep a local copy of each thumbnail.
//   node tools/7-youtube.mjs        Run it again whenever he publishes something new.
// Display titles come from tools/youtube-titles.json: [group, title, line two, English, number?]. A video without an entry
// still appears, under a tidied version of its YouTube title, and is listed at the end so an entry can be added.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { ROOT, pool } from './env.mjs';
const sharp = createRequire(import.meta.url)('sharp');
const CHANNEL = 'uMmF5s9O7EHr8yiuFb9A1Q'; // UULF + this is YouTube's own "long videos only" playlist
const OUT = path.join(ROOT, 'data/videos.json'), DIR = path.join(ROOT, 'assets/yt'), names = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'youtube-titles.json')));
const old = fs.existsSync(OUT) ? Object.fromEntries(JSON.parse(fs.readFileSync(OUT)).map(v => [v.id, v])) : {};
const headers = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36', 'accept-language': 'en-US,en', cookie: 'SOCS=CAI' };
const get = async u => { const r = await fetch(u, { headers, signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };
const find = (o, k, out = []) => { if (o && typeof o === 'object') for (const x in o) { if (x === k) out.push(o[x]); find(o[x], k, out); } return out; };
const json = (h, name) => JSON.parse(h.match(new RegExp(`var ${name} = (\\{.*?\\});(?:var|</script>)`, 's'))[1]);

const list = json(await (await get(`https://www.youtube.com/playlist?list=UULF${CHANNEL}`)).text(), 'ytInitialData');
const ids = [...new Set([...find(list, 'playlistVideoRenderer').map(v => v.videoId), ...find(list, 'lockupViewModel').map(v => v.contentId)])].filter(x => x?.length === 11);
if (!ids.length) throw new Error('YouTube returned no videos, so nothing was changed.');
fs.mkdirSync(DIR, { recursive: true });
const tidy = s => s.split(/\s*(?:\|+|౹+|\/\/)\s*/).filter(x => x && !/^(kavanamaali|కవనమాలి)$/i.test(x)).slice(0, 2);
const rows = [], skipped = [];
await pool(ids, 5, async id => {
  let v = old[id];
  if (!v) {
    const r = json(await (await get('https://www.youtube.com/watch?v=' + id)).text(), 'ytInitialPlayerResponse'), mf = r.microformat.playerMicroformatRenderer;
    if (!r.playabilityStatus.playableInEmbed) { skipped.push(id); return; }
    v = { id, d: new Date(mf.publishDate).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }), s: +r.videoDetails.lengthSeconds, yt: r.videoDetails.title };
  }
  const [a, b = ''] = tidy(v.yt), [g, t, by, en, n] = names[id] || [/conversation/i.test(v.yt) ? 'talk' : 'think', a, b, v.yt];
  rows.push({ id, d: v.d, s: v.s, g, t, by, en, ...(n && { n }), yt: v.yt });
  if (fs.existsSync(`${DIR}/${id}.webp`) && fs.existsSync(`${DIR}/${id}-s.webp`)) return;
  const img = Buffer.from(await (await get(`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`).catch(() => get(`https://i.ytimg.com/vi/${id}/hq720.jpg`))).arrayBuffer());
  await sharp(img).resize(1280, 720).webp({ quality: 80 }).toFile(`${DIR}/${id}.webp`);
  await sharp(img).resize(560, 315).webp({ quality: 78 }).toFile(`${DIR}/${id}-s.webp`);
});
rows.sort((a, b) => b.d.localeCompare(a.d) || (b.n || 0) - (a.n || 0) || ids.indexOf(a.id) - ids.indexOf(b.id));
fs.writeFileSync(OUT, '[\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
console.log(rows.length, 'videos', '| embedding not allowed:', skipped.length, '| no display title yet:', rows.filter(r => !names[r.id]).map(r => r.id).join(' ') || 'none');
