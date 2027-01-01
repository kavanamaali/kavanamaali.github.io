// Step 6: write the JSON the archive pages read, plus WebVTT captions. Then confirm every file the site will ask for exists.
import fs from 'node:fs'; import path from 'node:path';
import { ROOT } from './env.mjs'; import { manifest, probe, full, files, thumb, sound, isStill, partsOf, STORY_SPLIT, REEL_SPLIT } from './paths.mjs';
// A video and its subtitles can sit in different export folders.
const EXPORTS = fs.readdirSync(ROOT, { withFileTypes: true }).filter(e => e.isDirectory() && e.name.startsWith('instagram-')).map(e => path.join(ROOT, e.name));
const db = probe(), man = manifest(), D = path.join(ROOT, 'data'); fs.mkdirSync(D, { recursive: true });
// Captions of a talk in parts: each part gets its own file, timed from its own start.
const secs = t => t.split(/[:,]/).reduce((a, x, i) => i < 3 ? a * 60 + +x : a + x / 1000, 0), stamp = s => new Date(Math.round(s * 1000)).toISOString().slice(11, 23);
const cutCaptions = (s, lens) => { let from = 0; const cues = [...s.matchAll(/(\d\d:\d\d:\d\d,\d{3}) --> (\d\d:\d\d:\d\d,\d{3})\n([\s\S]*?)(?=\n\n|\s*$)/g)].map(c => [secs(c[1]), secs(c[2]), c[3]]);
  return lens.map(n => { const a = from, b = from += n; return cues.filter(c => c[1] > a && c[0] < b).map((c, i) => `${i + 1}\n${stamp(Math.max(0, c[0] - a))} --> ${stamp(Math.min(n, c[1] - a))}\n${c[2]}\n`).join('\n'); }); };
const groups = { posts: ['post'], reels: ['reel', 'igtv', 'live'], stories: ['story'] }, need = new Set(); let vtt = 0;
for (const [name, kinds] of Object.entries(groups)) {
  const rows = man.filter(p => kinds.includes(p.kind)).map(p => {
    const m = p.media.map((x, i) => {
      const q = db[x.id], snd = sound(p, x), type = isStill(x) ? (snd ? 2 : 0) : x.type === 'video' ? 1 : 0, r = [x.id, type, q.w, q.h];
      files(p, x).forEach(f => need.add(f)); if (snd) need.add(snd); if (i === 0 || x.type === 'video') need.add(thumb(p, x));
      if (type) r.push(Math.round(q.dur));
      const srt = x.srt && EXPORTS.map(e => path.join(e, x.srt)).find(f => fs.existsSync(f));
      if (srt) {
        const s = fs.readFileSync(srt, 'utf8').replace(/^\uFEFF/, '').replace(/\r/g, '');
        fs.mkdirSync(path.join(ROOT, 'media/captions'), { recursive: true });
        const put = (name, text) => { need.add(`media/captions/${name}.vtt`); fs.writeFileSync(path.join(ROOT, 'media/captions', name + '.vtt'), 'WEBVTT\n\n' + text); }; r.push(1); vtt++;
        if (partsOf(x)) { cutCaptions(s, partsOf(x)).forEach((t, i) => put(`${x.id}-${i + 1}`, t)); fs.rmSync(path.join(ROOT, 'media/captions', x.id + '.vtt'), { force: true }); }
        else put(x.id, s.replace(/(\d\d:\d\d:\d\d),(\d{3})/g, '$1.$2'));
      }
      if (partsOf(x)) r.push(...(r.length < 6 ? [0] : []), partsOf(x).map(Math.round));
      return r;
    });
    const o = { d: p.date, m }; if (p.caption) o.c = p.caption; if (p.likes) o.l = p.likes; if (p.kind === 'igtv' || p.kind === 'live') o.k = p.kind; return o;
  });
  fs.writeFileSync(path.join(D, name + '.json'), JSON.stringify(rows)); console.log(name, rows.length, (fs.statSync(path.join(D, name + '.json')).size / 1024).toFixed(0) + 'KB');
}
fs.writeFileSync(path.join(D, 'config.json'), JSON.stringify({ storySplit: STORY_SPLIT, reelSplit: REEL_SPLIT }));
// The home page needs only the newest posts and reels, and the totals.
const list = n => JSON.parse(fs.readFileSync(path.join(D, n + '.json'), 'utf8')), P = list('posts'), R = list('reels');
fs.writeFileSync(path.join(D, 'home.json'), JSON.stringify({ storySplit: STORY_SPLIT, reelSplit: REEL_SPLIT, counts: { posts: P.length, reels: R.length }, posts: P.slice(0, 15), reels: R.slice(0, 16) }));
const miss = [...need].filter(f => !fs.existsSync(path.join(ROOT, f))); const by = {}; miss.forEach(f => { const k = f.split('/')[0] + ' ' + (f.includes('thumbs') ? 'thumb' : path.extname(f)); by[k] = (by[k] || 0) + 1; });
console.log('captions', vtt, '| files needed', need.size, '| missing', miss.length, by);
if (process.argv.includes('--list')) console.log(miss.slice(0, 40).join('\n'));
