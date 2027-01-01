// Step 3: photos -> AVIF (max 1440px wide, metadata stripped), plus small WebP thumbnails and video posters. Resumable.
//   node tools/3-images.mjs [thumbs|photos|all] [main|story]
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import sharp from 'sharp';
import { ROOT, CACHE, FFMPEG, run, pool } from './env.mjs'; import { manifest, probe, full, thumb } from './paths.mjs';
os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); sharp.concurrency(1);
const [, , what = 'all', who = 'main'] = process.argv, db = probe(), t0 = Date.now(); let done = 0; const fails = [];
const posts = manifest().filter(p => (p.kind === 'story') === (who === 'story'));
const save = async (out, img) => { fs.mkdirSync(path.dirname(out), { recursive: true }); await img.toFile(out + '.part'); fs.renameSync(out + '.part', out); done++; };
const guard = (m, f) => f().catch(e => fails.push(m.src + ' ' + e.message.replace(/\s+/g, ' ').slice(0, 200)));
const width = who === 'story' ? 320 : 480;
if (what !== 'photos') {
  const jobs = posts.flatMap(p => p.media.map((m, i) => ({ m, i, out: path.join(ROOT, thumb(p, m)) }))).filter(j => (j.i === 0 || j.m.type === 'video') && !fs.existsSync(j.out));
  await pool(jobs, 4, ({ m, out }) => guard(m, async () => {
    let src = m.file;
    if (m.type === 'video') { src = path.join(CACHE, m.id + '.png'); await run(FFMPEG, ['-v', 'error', '-y', '-ss', '' + Math.min(1.2, db[m.id].dur * 0.25).toFixed(2), '-i', m.file, '-frames:v', '1', '-vf', `scale=${width}:-2`, src]); if (!fs.existsSync(src)) await run(FFMPEG, ['-v', 'error', '-y', '-i', m.file, '-frames:v', '1', src]); }
    await save(out, sharp(src).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 74, effort: 5 }));
    if (src !== m.file) fs.unlinkSync(src);
  }));
  console.log(who, 'thumbs', done, 'of', jobs.length, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
if (what !== 'thumbs') {
  done = 0; const jobs = posts.flatMap(p => p.media.map(m => ({ m, out: path.join(ROOT, full(p, m)) }))).filter(j => j.m.type === 'image' && !fs.existsSync(j.out));
  await pool(jobs, 4, ({ m, out }) => guard(m, () => save(out, sharp(m.file).rotate().resize({ width: 1440, height: 2560, fit: 'inside', withoutEnlargement: true }).avif({ quality: 55, effort: 3 }))));
  console.log(who, 'photos', done, 'of', jobs.length, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
console.log('failed', fails.length, fails.slice(0, 8));
