// Minimal HTML tree parser, sufficient for Instagram's machine-generated export pages.
const VOID = new Set(['img', 'br', 'meta', 'link', 'input', 'hr', 'source']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
export const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1));
  return ENT[e] ?? m;
});
export function parse(html) {
  const start = html.indexOf('<main');
  const root = { tag: 'root', attrs: {}, kids: [] };
  const stack = [root];
  const re = /<(\/?)([a-z0-9]+)((?:[^>"]|"[^"]*")*)>|([^<]+)/gi;
  re.lastIndex = start;
  let m;
  while ((m = re.exec(html))) {
    const top = stack[stack.length - 1];
    if (m[4] !== undefined) { top.kids.push(decode(m[4])); continue; }
    const tag = m[2].toLowerCase();
    if (m[1]) {
      let i = stack.length - 1;
      while (i > 0 && stack[i].tag !== tag) i--;
      if (i > 0) stack.length = i;
      if (tag === 'main') break;
      continue;
    }
    const attrs = {};
    for (const a of m[3].matchAll(/([\w-]+)="([^"]*)"/g)) attrs[a[1]] = decode(a[2]);
    const node = { tag, attrs, kids: [] };
    top.kids.push(node);
    if (!VOID.has(tag) && !m[3].endsWith('/')) stack.push(node);
  }
  return root.kids[0];
}
export const els = n => n.kids.filter(k => typeof k !== 'string');
export const text = n => typeof n === 'string' ? n : n.tag === 'br' ? '\n' : n.kids.map(text).join('');
export const has = (n, c) => (n.attrs.class || '').split(' ').includes(c);
export function* walk(n) { if (typeof n === 'string') return; yield n; for (const k of n.kids) yield* walk(k); }
export const findAll = (n, f) => [...walk(n)].filter(f);
