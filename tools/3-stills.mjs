// Step 3: find videos that are really one still picture with music, and publish them as a photo plus a sound file instead.
//   node tools/3-stills.mjs check [part parts] [seconds]   look at every video, in resumable runs (part 0 2 and part 1 2 can run side by side)
//   node tools/3-stills.mjs list                           write .cache/stills.json, which every later step reads
//   node tools/3-stills.mjs make [seconds]                 write the photos and sound files; the sound is copied bit for bit
// A video counts as still only if no spot on a 96 x 168 grid ever changes visibly, looking four times a second.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import sharp from 'sharp';
import { ROOT, CACHE, FFMPEG, run, pool } from './env.mjs'; import { manifest, probe, full, sound } from './paths.mjs';
sharp.concurrency(1);
const [, , what, a1, a2, a3] = process.argv, db = probe(), t0 = Date.now(), late = s => (Date.now() - t0) / 1000 > s;
const W = 96, H = 168, N = W * H, STOP = 40, LIMIT = 10; // brightness change, 0 to 255: compression noise stays under 10
const seenFile = k => path.join(CACHE, `stills-seen-${k}.json`);
const seen = () => Object.assign({}, ...fs.readdirSync(CACHE).filter(f => /^stills-seen-/.test(f)).map(f => JSON.parse(fs.readFileSync(path.join(CACHE, f)))));

const change = m => new Promise(ok => { // biggest change of any spot against the first frame; stops early once it clearly moves
  const c = spawn(FFMPEG, ['-v', 'error', '-i', m.file, '-map', '0:v:0', '-vf', `fps=4:round=up,scale=${W}:${H}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'ignore'] });
  let rest = Buffer.alloc(0), first = null, worst = 0, done = false;
  c.stdout.on('data', d => {
    if (done) return; rest = Buffer.concat([rest, d]);
    while (rest.length >= N && !done) {
      const f = rest.subarray(0, N); if (!first) first = Buffer.from(f); else for (let i = 0; i < N; i++) { const x = Math.abs(f[i] - first[i]); if (x > worst) worst = x; }
      rest = rest.subarray(N); if (worst >= STOP) { done = true; c.kill(); }
    }
  });
  c.on('close', () => ok(first ? worst : 255)); c.on('error', () => ok(255));
});

if (what === 'check') {
  const part = +a1 || 0, parts = +a2 || 1, had = seen(), now = fs.existsSync(seenFile(part)) ? JSON.parse(fs.readFileSync(seenFile(part))) : {}; let n = 0;
  const jobs = manifest().flatMap(p => p.media.filter(m => m.type === 'video')).filter((m, i) => i % parts === part && !(m.id in had)).sort((a, b) => db[a.id].vbr - db[b.id].vbr);
  await pool(jobs, 2, async m => { if (late(+a3 || 1e9)) return; now[m.id] = await change(m); n++; });
  fs.writeFileSync(seenFile(part), JSON.stringify(now)); console.log('checked', n, '| left', jobs.length - n);
}
if (what === 'list') {
  const s = seen(), out = {}; // value: does it have sound?
  for (const p of manifest()) for (const m of p.media) if (m.type === 'video' && !m.srt && s[m.id] < LIMIT) out[m.id] = db[m.id].abr ? 1 : 0;
  fs.writeFileSync(path.join(CACHE, 'stills.json'), JSON.stringify(out)); console.log('still pictures', Object.keys(out).length, '| of these silent', Object.values(out).filter(x => !x).length);
}
if (what === 'make') {
  const jobs = manifest().flatMap(p => p.media.map(m => ({ m, pic: path.join(ROOT, full(p, m)), snd: sound(p, m) && path.join(ROOT, sound(p, m)) }))).filter(j => j.m.type === 'video' && j.pic.endsWith('.avif') && !(fs.existsSync(j.pic) && (!j.snd || fs.existsSync(j.snd)))); let n = 0; const fails = [];
  await pool(jobs, 4, async ({ m, pic, snd }) => {
    if (late(+a1 || 1e9)) return; const png = path.join(CACHE, m.id + '-still.png');
    try {
      fs.mkdirSync(path.dirname(pic), { recursive: true });
      await run(FFMPEG, ['-v', 'error', '-y', '-ss', (db[m.id].dur / 2).toFixed(2), '-i', m.file, '-frames:v', '1', png]);
      if (!fs.existsSync(png)) await run(FFMPEG, ['-v', 'error', '-y', '-i', m.file, '-frames:v', '1', png]); // picture track shorter than the sound
      await sharp(png).resize({ width: 1440, height: 2560, fit: 'inside', withoutEnlargement: true }).avif({ quality: 60, effort: 3 }).toFile(pic + '.part'); fs.renameSync(pic + '.part', pic); fs.unlinkSync(png);
      if (snd) { const tmp = snd.replace(/\.m4a$/, '.part.m4a'); await run(FFMPEG, ['-v', 'error', '-y', '-i', m.file, '-vn', '-map', '0:a:0', '-c:a', 'copy', '-map_metadata', '-1', '-map_chapters', '-1', '-movflags', '+faststart', tmp]); fs.renameSync(tmp, snd); }
      n++;
    } catch (e) { fails.push(m.id + ' ' + e.message.replace(/\s+/g, ' ').slice(0, 160)); }
  });
  console.log('made', n, '| left', jobs.length - n - fails.length, '| failed', fails.length, fails.slice(0, 5));
}
