// Where each published file lives. Stories and the newer reels sit in separate folders, and each folder is its own GitHub Pages
// repo (served at /stories-1/ and so on), so the main site and every companion repo stay under GitHub's 1 GB limit.
// assets/js/common.js mirrors these rules; the two dates reach it through data/config.json.
import fs from 'node:fs'; import path from 'node:path'; import { CACHE } from './env.mjs';
const read = f => JSON.parse(fs.readFileSync(path.join(CACHE, f)));
export const manifest = () => read('manifest.json');
export const probe = () => read('probe.json');
export const STORY_SPLIT = '2025-07-01'; // stories before this date go to stories-1, the rest to stories-2
export const REEL_SPLIT = '2025-01-01'; // reels from this date on go to reels-1, the older ones stay in the main site
const stills = fs.existsSync(path.join(CACHE, 'stills.json')) ? read('stills.json') : {}; // videos published as photo + sound, see 3-stills.mjs
export const isStill = m => m.id in stills;
const parts = fs.existsSync(path.join(CACHE, 'parts.json')) ? read('parts.json') : {}; // talks too long for one file, see split.mjs
export const partsOf = m => parts[m.id]; // length of each part in seconds
const y = p => p.date.slice(0, 4), ym = p => p.date.slice(0, 7);
const story = p => `${p.date < STORY_SPLIT ? 'stories-1' : 'stories-2'}/${ym(p)}/`;
const newReel = p => p.kind !== 'post' && p.date >= REEL_SPLIT;
export const full = (p, m) => {
  const video = m.type === 'video' && !isStill(m);
  if (p.kind === 'story') return story(p) + m.id + (video ? '.mp4' : '.avif');
  if (newReel(p)) return `reels-1/${y(p)}/${m.id}${video ? '.mp4' : '.avif'}`;
  return video ? `media/videos/${y(p)}/${m.id}.mp4` : `media/photos/${y(p)}/${m.id}.avif`;
};
export const files = (p, m) => partsOf(m) ? partsOf(m).map((_, i) => full(p, m).replace(/\.mp4$/, `-${i + 1}.mp4`)) : [full(p, m)];
export const sound = (p, m) => stills[m.id] ? full(p, m).replace(/\.avif$/, '.m4a') : null; // sits next to its photo
export const thumb = (p, m) => p.kind === 'story' ? `${story(p)}thumbs/${m.id}.webp` : `media/thumbs/${y(p)}/${m.id}.webp`;
