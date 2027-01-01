// Shared helpers. Set FFMPEG_DIR to the folder holding ffmpeg.exe/ffprobe.exe, or have them on PATH.
import path from 'node:path';
import { execFile } from 'node:child_process';
export const ROOT = path.resolve(import.meta.dirname, '..');
export const CACHE = path.join(ROOT, '.cache');
const bin = n => process.env.FFMPEG_DIR ? path.join(process.env.FFMPEG_DIR, n) : n;
export const FFMPEG = bin('ffmpeg'), FFPROBE = bin('ffprobe');
export const run = (cmd, args) => new Promise((ok, no) =>
  execFile(cmd, args, { maxBuffer: 1 << 26, windowsHide: true }, (e, so, se) => e ? no(new Error((se || e.message).slice(-600))) : ok(so)));
export async function pool(list, n, fn) {
  let i = 0; const go = async () => { while (i < list.length) { const k = i++; await fn(list[k], k); } };
  await Promise.all(Array.from({ length: n }, go));
}
