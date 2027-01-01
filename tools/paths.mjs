// Where each published file lives. Stories sit in separate volumes: each is its own GitHub Pages repo
// (served at /stories-1/ and so on), so the main site and every volume stay under GitHub's 1 GB limit.
import fs from 'node:fs'; import path from 'node:path'; import { CACHE } from './env.mjs';
export const manifest = () => JSON.parse(fs.readFileSync(path.join(CACHE, 'manifest.json')));
export const probe = () => JSON.parse(fs.readFileSync(path.join(CACHE, 'probe.json')));
export const STORY_SPLIT = '2025-01-01'; // stories before this date go to volume 1, the rest to volume 2
export const base = p => p.kind === 'story' ? (p.date < STORY_SPLIT ? 'stories-1/' : 'stories-2/') : 'media/';
const y = p => p.date.slice(0, 4), ym = p => p.date.slice(0, 7);
export const full = (p, m) => p.kind === 'story'
  ? `${base(p)}${ym(p)}/${m.id}.${m.type === 'video' ? 'mp4' : 'avif'}`
  : m.type === 'video' ? `media/videos/${y(p)}/${m.id}.mp4` : `media/photos/${y(p)}/${m.id}.avif`;
export const thumb = (p, m) => p.kind === 'story' ? `${base(p)}${ym(p)}/thumbs/${m.id}.webp` : `media/thumbs/${y(p)}/${m.id}.webp`;
