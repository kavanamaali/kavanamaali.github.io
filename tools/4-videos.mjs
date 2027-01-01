// Step 4: make web versions of every video. Resumable: finished files are skipped.
//   node tools/4-videos.mjs [main|story]
// Already-light videos are copied bit for bit. Heavy ones are re-encoded (H.264, about VMAF 95), and the
// original stream is kept whenever re-encoding would not save at least 12%. Metadata is always stripped.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { ROOT, CACHE, FFMPEG, run, pool } from './env.mjs'; import { manifest, probe, full, isStill, partsOf } from './paths.mjs'; import { split } from './split.mjs';
os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);
const which = process.argv[2], db = probe(), LOG = path.join(CACHE, `video-${which}.log`);
const LIMIT = 95e6; // GitHub rejects files over 100 MB
const HEAVY = which === 'story' ? 600000 : 120000; // the story volumes have room, so nearly all stories stay untouched originals
const jobs = manifest().filter(p => (p.kind === 'story') === (which === 'story'))
  .flatMap(p => p.media.filter(m => m.type === 'video' && !isStill(m) && !partsOf(m)).map(m => ({ m, out: path.join(ROOT, full(p, m)), q: db[m.id] })))
  .filter(j => !fs.existsSync(j.out)).sort((a, b) => (a.q.vbr > HEAVY) - (b.q.vbr > HEAVY) || b.q.dur * b.q.vbr - a.q.dur * a.q.vbr);
const log = s => fs.appendFileSync(LOG, s + '\n');
log(`start ${jobs.length} videos`); let n = 0; const t0 = Date.now();
await pool(jobs, +process.env.JOBS || 2, async ({ m, out, q }) => {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const tmp = out.replace(/\.mp4$/, '.part.mp4'), head = ['-v', 'error', '-y', '-i', m.file, '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_chapters', '-1'];
  const audio = q.abr > 80000 ? ['-c:a', 'aac', '-b:a', '64k'] : ['-c:a', 'copy'], tail = ['-movflags', '+faststart', tmp];
  try {
    let mode = 'copy';
    if (q.vbr > HEAVY) {
      const long = q.dur > 2400, crf = long ? 30 : which === 'story' ? 27 : 28; // talks over 40 minutes go to 480p
        await run(FFMPEG, [...head, '-c:v', 'libx264', '-preset', 'medium', '-crf', '' + crf, '-pix_fmt', 'yuv420p', '-vf', long && q.w > 480 ? 'scale=480:-2' : 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-threads', long ? '3' : '2', ...audio, ...tail]);
        mode = 'crf' + crf;
      if (fs.statSync(tmp).size > m.bytes * 0.88) mode = 'copy';
    }
    if (mode === 'copy') await run(FFMPEG, [...head, '-c:v', 'copy', ...audio, ...tail]);
    if (fs.statSync(tmp).size > LIMIT) { // too big for GitHub: publish it in parts of about 70 MB
      const made = await split(m.id, Math.ceil(fs.statSync(tmp).size / 75e6), tmp); fs.rmSync(tmp); return log(`${++n}/${jobs.length} ${mode} in ${made.length} parts ${m.id}`);
    }
    fs.renameSync(tmp, out); const z = fs.statSync(out).size;
    log(`${++n}/${jobs.length} ${mode} ${(m.bytes / 1e6).toFixed(1)} -> ${(z / 1e6).toFixed(1)}MB ${m.id} ${((Date.now() - t0) / 60000).toFixed(1)}min${z > LIMIT ? ' TOO BIG' : ''}`);
  } catch (e) { log(`FAIL ${m.id} ${e.message.replace(/\s+/g, ' ')}`); }
});
log('done'); console.log(which, 'done', fs.readFileSync(LOG, 'utf8').split('\n').filter(l => /FAIL|TOO BIG/.test(l)).join('\n') || 'no failures');
