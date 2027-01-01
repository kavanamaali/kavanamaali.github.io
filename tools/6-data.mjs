// Step 6: write the JSON the archive pages read, plus WebVTT captions. Then confirm every file the site will ask for exists.
import fs from 'node:fs'; import path from 'node:path';
import { ROOT } from './env.mjs'; import { manifest, probe, full, thumb, sound, isStill, STORY_SPLIT, REEL_SPLIT } from './paths.mjs';
// A video and its subtitles can sit in different export folders.
const EXPORTS = fs.readdirSync(ROOT, { withFileTypes: true }).filter(e => e.isDirectory() && e.name.startsWith('instagram-')).map(e => path.join(ROOT, e.name));
const db = probe(), man = manifest(), D = path.join(ROOT, 'data'); fs.mkdirSync(D, { recursive: true });
const groups = { posts: ['post'], reels: ['reel', 'igtv', 'live'], stories: ['story'] }, need = new Set(); let vtt = 0;
for (const [name, kinds] of Object.entries(groups)) {
  const rows = man.filter(p => kinds.includes(p.kind)).map(p => {
    const m = p.media.map((x, i) => {
      const q = db[x.id], snd = sound(p, x), type = isStill(x) ? (snd ? 2 : 0) : x.type === 'video' ? 1 : 0, r = [x.id, type, q.w, q.h];
      need.add(full(p, x)); if (snd) need.add(snd); if (i === 0 || x.type === 'video') need.add(thumb(p, x));
      if (type) r.push(Math.round(q.dur));
      const srt = x.srt && EXPORTS.map(e => path.join(e, x.srt)).find(f => fs.existsSync(f));
      if (srt) {
        need.add(`media/captions/${x.id}.vtt`);
        const s = fs.readFileSync(srt, 'utf8').replace(/^\uFEFF/, '').replace(/\r/g, '');
        fs.mkdirSync(path.join(ROOT, 'media/captions'), { recursive: true });
        fs.writeFileSync(path.join(ROOT, 'media/captions', x.id + '.vtt'), 'WEBVTT\n\n' + s.replace(/(\d\d:\d\d:\d\d),(\d{3})/g, '$1.$2')); r.push(1); vtt++;
      }
      return r;
    });
    const o = { d: p.date, m }; if (p.caption) o.c = p.caption; if (p.likes) o.l = p.likes; if (p.kind === 'igtv' || p.kind === 'live') o.k = p.kind; return o;
  });
  fs.writeFileSync(path.join(D, name + '.json'), JSON.stringify(rows)); console.log(name, rows.length, (fs.statSync(path.join(D, name + '.json')).size / 1024).toFixed(0) + 'KB');
}
fs.writeFileSync(path.join(D, 'config.json'), JSON.stringify({ storySplit: STORY_SPLIT, reelSplit: REEL_SPLIT }));
const miss = [...need].filter(f => !fs.existsSync(path.join(ROOT, f))); const by = {}; miss.forEach(f => { const k = f.split('/')[0] + ' ' + (f.includes('thumbs') ? 'thumb' : path.extname(f)); by[k] = (by[k] || 0) + 1; });
console.log('captions', vtt, '| files needed', need.size, '| missing', miss.length, by);
if (process.argv.includes('--list')) console.log(miss.slice(0, 40).join('\n'));
