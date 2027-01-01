// Step 5: cut the eight book covers (and the home page photos) out of his own posts. Corners are in source pixels: TL TR BL BR.
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp';
import { ROOT, CACHE, FFMPEG, run } from './env.mjs'; import { manifest } from './paths.mjs';
const file = Object.fromEntries(manifest().flatMap(p => p.media).map(m => [m.id, m.file]));
const B = [
  ['1-manasu-nesina-kathalu', '18057266659836495', [121, 127, 656, 127, 121, 935, 656, 935]],
  ['2-garalakantuni-ganam-vinu', '18150891949245820', [293, 178, 703, 178, 296, 793, 703, 793]],
  ['3-aparajita', '18265789960074258', [232, 117, 704, 161, 234, 946, 703, 898]],
  ['4-vaitarani-odduna', '18057266659836495', [790, 127, 1319, 127, 790, 935, 1319, 935]],
  ['5-nrukesari', '18014834858291962', [762, 2, 1438, 2, 762, 1062, 1438, 1062]],
  ['6-neelakurinji', null, [623, 534, 1001, 619, 641, 1109, 1070, 1168]],
  ['7-narudi-bratuku-natana', '18116368582573943', [642, 413, 1210, 410, 646, 1326, 1210, 1335]],
  ['8-eeswarudi-talapu-ghatana', '18036466187901547', [196, 186, 1210, 162, 200, 1616, 1164, 1690]],
];
B[5][1] = manifest().find(p => p.kind === 'post' && p.date.startsWith('2025-09-24T08:06')).media[0].id;
const out = path.join(ROOT, 'assets/img/books'); fs.mkdirSync(out, { recursive: true });
for (const [name, id, q] of B) {
  const tmp = path.join(CACHE, name + '.png');
  await run(FFMPEG, ['-v', 'error', '-y', '-i', file[id], '-vf', `perspective=${q.join(':')}:interpolation=cubic:sense=source,scale=640:976`, '-frames:v', '1', tmp]);
  const sharpened = await sharp(tmp).sharpen({ sigma: 0.6 }).png().toBuffer();
  await sharp(tmp).sharpen({ sigma: 0.6 }).webp({ quality: 86 }).toFile(path.join(out, name + '.webp')); fs.unlinkSync(tmp);
  // Smaller copies for screens that cannot show all 640 pixels
  for (const w of [400, 520]) await sharp(sharpened).resize({ width: w }).webp({ quality: 86 }).toFile(path.join(out, `${name}-${w}.webp`));
}
const P = path.join(ROOT, 'assets/img');
// The portrait (about.webp) was chosen by hand and is not made here.
for (const [name, id, w] of [['ride-rest', '17994934347003350', 1440]])
  await sharp(file[id]).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(P, name + '.webp'));
console.log('covers and photos written');
