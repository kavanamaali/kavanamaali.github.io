// Cut a long talk into parts, because GitHub refuses files over 100 MB. Nothing is re-encoded: each cut falls on a key frame,
// inside a pause in the sound when there is one within a minute of the even split. The player joins the parts again.
//   node tools/split.mjs <media id> <number of parts> [encoded file]
// Writes {id}-1.mp4, {id}-2.mp4 ... beside the usual path and notes their lengths in .cache/parts.json for 6-data.mjs.
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { pathToFileURL } from 'node:url';
import { ROOT, CACHE, FFMPEG, FFPROBE, run } from './env.mjs'; import { manifest, full } from './paths.mjs';
const NOTE = path.join(CACHE, 'parts.json');
const packets = async f => { // [video packets, audio packets]
  const s = (await run(FFPROBE, ['-v', 'error', '-show_entries', 'packet=codec_type', '-of', 'csv=p=0', f])).split(/\s+/); return [s.filter(x => x.startsWith('video')).length, s.filter(x => x.startsWith('audio')).length];
};
const length = async f => +(await run(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]));
const pauses = (f, from, secs) => new Promise((ok, no) => execFile(FFMPEG, ['-hide_banner', '-nostats', '-ss', '' + from, '-t', '' + secs, '-i', f, '-vn', '-af', 'silencedetect=noise=-32dB:d=0.35', '-f', 'null', '-'],
  { maxBuffer: 1 << 26, windowsHide: true }, (e, so, se) => { if (e) return no(e); const a = [...se.matchAll(/silence_start: (-?[\d.]+)/g)], b = [...se.matchAll(/silence_end: ([\d.]+)/g)]; ok(a.map((x, i) => [from + +x[1], from + (b[i] ? +b[i][1] : secs)])); }));

export async function split(id, n, src) {
  let p, m; for (const q of manifest()) for (const x of q.media) if (x.id === id) { p = q; m = x; }
  const out = path.join(ROOT, full(p, m)); src ||= out; const total = await length(src);
  const keys = (await run(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts_time,flags', '-of', 'csv=p=0', src])).split('\n').filter(l => /,K/.test(l)).map(l => parseFloat(l));
  const cuts = await Promise.all(Array.from({ length: n - 1 }, async (_, i) => {
    const want = total * (i + 1) / n, near = keys.filter(k => Math.abs(k - want) < 60).sort((a, b) => Math.abs(a - want) - Math.abs(b - want)), quiet = await pauses(src, want - 62, 124);
    const k = near.find(t => quiet.some(([a, b]) => t >= a && t <= b - .05)); console.log(`cut ${i + 1}: even split ${want.toFixed(1)} s, using ${(k ?? near[0]).toFixed(2)} s`, k ? '(in a pause)' : '(no pause on a key frame)'); return k ?? near[0];
  }));
  fs.mkdirSync(path.dirname(out), { recursive: true }); const base = out.replace(/\.mp4$/, '');
  await run(FFMPEG, ['-v', 'error', '-y', '-i', src, '-map', '0', '-c', 'copy', '-map_metadata', '-1', '-f', 'segment', '-segment_times', cuts.map(c => (c - .01).toFixed(3)).join(','), '-segment_start_number', '1',
    '-reset_timestamps', '1', '-segment_format', 'mp4', '-segment_format_options', 'movflags=+faststart', `${base}-%d.mp4`]);
  const files = Array.from({ length: n }, (_, i) => `${base}-${i + 1}.mp4`), [a, ...b] = await Promise.all([src, ...files].map(packets)), sum = k => b.reduce((s, x) => s + x[k], 0);
  files.forEach((f, i) => console.log(path.basename(f), (fs.statSync(f).size / 1e6).toFixed(1) + ' MB'));
  if (sum(0) !== a[0] || sum(1) !== a[1]) throw new Error(`parts do not add up: video ${sum(0)} of ${a[0]}, audio ${sum(1)} of ${a[1]}`);
  console.log(`nothing lost: ${a[0]} video and ${a[1]} audio packets`);
  const all = fs.existsSync(NOTE) ? JSON.parse(fs.readFileSync(NOTE)) : {}, edge = [0, ...cuts, total]; all[id] = files.map((_, i) => +(edge[i + 1] - edge[i]).toFixed(3)); fs.writeFileSync(NOTE, JSON.stringify(all));
  return files;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await split(process.argv[2], +process.argv[3], process.argv[4]);
