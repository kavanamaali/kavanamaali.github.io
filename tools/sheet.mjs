// Contact sheet helper for reviewing media: node tools/sheet.mjs out.jpg <regex|every:N> [kind] [cols] [max]
import sharp from 'sharp'; import path from 'node:path'; import { ROOT } from './env.mjs'; import { manifest, thumb } from './paths.mjs';
const [, , out, sel, kind = 'post', cols = 10, max = 60] = process.argv;
let L = manifest().filter(p => kind.split(',').includes(p.kind)).map((p, i) => ({ ...p, i }));
if (sel.startsWith('every:')) L = L.filter((_, i) => i % +sel.slice(6) === 0); else { const r = new RegExp(sel, 'iu'); L = L.filter(p => r.test(p.caption) || r.test(p.date)); }
console.log(L.length, 'matches'); L = L.slice(0, +max); const W = 150, H = 190, C = +cols, R = Math.ceil(L.length / C);
const c = await Promise.all(L.map(async (p, k) => [{ input: await sharp(path.join(ROOT, thumb(p, p.media[0]))).resize(W - 4, H - 20, { fit: 'cover' }).toBuffer(), left: k % C * W + 2, top: Math.floor(k / C) * H }, { input: Buffer.from(`<svg width="${W}" height="18"><text x="3" y="13" font-size="12" font-family="Arial" fill="#fff">${p.i} ${p.date.slice(2, 10)} x${p.media.length}</text></svg>`), left: k % C * W, top: Math.floor(k / C) * H + H - 20 }]));
await sharp({ create: { width: C * W, height: R * H, channels: 3, background: '#222' } }).composite(c.flat()).jpeg({ quality: 78 }).toFile(out);
