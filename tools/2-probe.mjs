// Step 2: measure every media file (size, duration, bitrate) into .cache/probe.json. Safe to re-run; only new files are probed.
import fs from 'node:fs'; import path from 'node:path';
import { CACHE, FFPROBE, run, pool } from './env.mjs';
const man = JSON.parse(fs.readFileSync(path.join(CACHE, 'manifest.json')));
const F = path.join(CACHE, 'probe.json'), db = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F)) : {};
const todo = man.flatMap(p => p.media).filter(m => !db[m.id]); const bad = [];
const limit = Date.now() + (+process.env.SECONDS_MAX || 1e6) * 1000;
await pool(todo, 8, async m => {
  if (Date.now() > limit) return;
  try {
    const j = JSON.parse(await run(FFPROBE, ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,avg_frame_rate,bit_rate,nb_frames:stream_side_data=rotation:format=duration', '-of', 'json', m.file]));
    const v = j.streams.filter(s => s.codec_type === 'video').sort((a, b) => b.width - a.width)[0], a = j.streams.find(s => s.codec_type === 'audio');
    const [n, d] = (v.avg_frame_rate || '0/1').split('/').map(Number);
    db[m.id] = { t: m.type[0], c: v.codec_name, w: v.width, h: v.height, rot: v.side_data_list?.[0]?.rotation, dur: +j.format.duration || 0, fps: d ? +(n / d).toFixed(2) : 0, vbr: +v.bit_rate || 0, abr: a ? +a.bit_rate || 1 : 0, nv: j.streams.length };
  } catch (e) { bad.push([m.src, e.message.slice(0, 160)]); }
});
fs.writeFileSync(F, JSON.stringify(db));
console.log('probed', Object.keys(db).length, 'of', man.flatMap(p => p.media).length, 'failed', bad.length, bad.slice(0, 5));
const s = {};
for (const p of man) for (const m of p.media) { const q = db[m.id]; if (!q) continue; const k = (s[p.kind + ' ' + m.type] ??= { n: 0, hours: 0, MB: 0, codecs: {}, sizes: {} }); k.n++; k.hours += q.dur / 3600 * (m.type === 'video'); k.MB += m.bytes / 1e6; k.codecs[q.c] = (k.codecs[q.c] || 0) + 1; const z = q.w + 'x' + q.h; k.sizes[z] = (k.sizes[z] || 0) + 1; }
for (const k in s) console.log(k.padEnd(14), s[k].n, 'files', s[k].hours.toFixed(2) + 'h', Math.round(s[k].MB) + 'MB', s[k].hours ? 'avg ' + Math.round(s[k].MB * 8000 / (s[k].hours * 3600)) + 'kbps' : '', JSON.stringify(s[k].codecs), Object.entries(s[k].sizes).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x.join(':')).join(' '));
