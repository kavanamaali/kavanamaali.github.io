// Stops come from his own posters and stories. Coordinates are the public locations of those towns and temples.
import { $ } from './common.js';
const RIDES = {
  south: { title: '14 రోజులు, 3 రాష్ట్రాలు, 26 ప్రదేశాలు', note: 'Fourteen days, three states, twenty-six places. These are the ones he named in his stories.', stops: [
    ['నారాయణవనం', 'Narayanavanam', 79.58, 13.42, -1], ['కైలాసకోన', 'Kailasakona falls', 79.72, 13.58, 1], ['పాండిచ్చేరి', 'Pondicherry', 79.83, 11.93, 1], ['శ్రీరంగం', 'Srirangam', 78.69, 10.86, -1, -9], ['కారైకుడి', 'Karaikudi', 78.78, 10.07, 1], ['రామేశ్వరం', 'Rameswaram', 79.31, 9.29, -1], ['ధనుష్కోటి', 'Dhanushkodi', 79.42, 9.16, 1], ['కన్యాకుమారి', 'Kanyakumari', 77.55, 8.09, 1], ['తిరువనంతపురం', 'Thiruvananthapuram', 76.95, 8.5, -1], ['తెన్కాశి', 'Tenkasi', 77.31, 8.96, 1], ['మధురై', 'Madurai', 78.12, 9.92, -1], ['తిరుప్పరంకుండ్రం', 'Thiruparankundram', 78.07, 9.86, 0], ['కొడైకెనాల్', 'Kodaikanal', 77.49, 10.24, -1], ['పళని', 'Palani', 77.52, 10.45, 1]] },
  temples: { title: 'హైదరాబాద్ నుండి కాంచీపురం, తిరిగి విజయవాడ మీదుగా', note: 'From his ride poster, in his order. At Ahobilam he visited all nine shrines.', stops: [
    ['ఒంటిమిట్ట', 'Vontimitta', 79.03, 14.39, -1], ['తిరుపతి', 'Tirupati', 79.42, 13.63, -1], ['గుడిమల్లం', 'Gudimallam', 79.58, 13.6, 1, 13], ['తిరుత్తణి', 'Tiruttani', 79.62, 13.18, -1], ['కాంచీపురం', 'Kanchipuram', 79.7, 12.83, 1], ['శ్రీకాళహస్తి', 'Srikalahasti', 79.7, 13.75, 1, -9], ['పెంచలకోన', 'Penchalakona', 79.45, 14.33, 1], ['అహోబిలం', 'Ahobilam', 78.72, 15.13, -1], ['శ్రీశైలం', 'Srisailam', 78.87, 16.07, -1], ['త్రిపురాంతకం', 'Tripurantakam', 79.46, 16.01, 1, 15], ['కోటప్పకొండ', 'Kotappakonda', 80.03, 16.15, -1, -13], ['చీరాల బీచ్', 'Chirala beach', 80.42, 15.81, 1], ['గుంటూరు', 'Guntur', 80.44, 16.3, 1], ['విజయవాడ', 'Vijayawada', 80.65, 16.51, 1]] },
  warmup: { title: 'సంవత్సరాంతపు వార్మప్', note: 'The last day of 2026: seven temples around Hyderabad, and a promise on the poster that a big trip is coming soon.', near: true, stops: [
    ['రత్నాలయం', 'Ratnalayam, Shamirpet', 78.57, 17.6, -1], ['వర్గల్', 'Vidya Saraswati, Wargal', 78.61, 17.77, -1], ['కొమురవెల్లి', 'Komuravelli Mallanna', 78.87, 17.93, 1], ['కొలనుపాక', 'Kolanupaka Jain temple', 79.03, 17.69, 1], ['యాదగిరిగుట్ట', 'Yadagirigutta', 78.945, 17.59, 1, -4], ['పాత యాదగిరిగుట్ట', 'Patha Yadagirigutta', 78.92, 17.6, -1], ['స్వర్ణగిరి', 'Swarnagiri', 78.88, 17.52, 1]] },
};
const HOME = ['హైదరాబాద్', 'Hyderabad', 78.48, 17.39, -1];
const COAST = [[82.3, 17], [82.35, 16.6], [81.7, 16.3], [81.25, 15.95], [80.9, 15.75], [80.45, 15.78], [80.1, 15.3], [80.05, 14.6], [80.15, 14], [80.3, 13.4], [80.28, 13], [80.2, 12.5], [79.87, 11.95], [79.8, 11.4], [79.85, 10.3], [79.3, 10.25], [79, 9.7], [78.95, 9.3], [79.45, 9.13], [78.6, 9.05], [78.2, 8.8], [78.1, 8.4], [77.55, 8.05], [77.1, 8.3], [76.85, 8.55], [76.5, 9.1], [76.25, 9.9], [75.9, 10.8], [75.4, 11.7], [74.85, 12.8], [74.4, 14], [73.9, 15.3], [73.3, 17]];
const W = 600, H = 720;

const spline = p => { // Catmull-Rom through every stop
  let d = `M${p[0]}`; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c, k = 7; d += `C${b[0] + (c[0] - a[0]) / k} ${b[1] + (c[1] - a[1]) / k} ${c[0] - (e[0] - b[0]) / k} ${c[1] - (e[1] - b[1]) / k} ${c}`; } return d;
};
export function drawRides() {
  const svg = $('#map'), sign = $('#sign'), tabs = [...document.querySelectorAll('.ride-tabs button')], calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let seen = false;
  const render = key => {
    const r = RIDES[key], all = [HOME, ...r.stops], xs = all.map(s => s[2]), ys = all.map(s => s[3]), pad = r.near ? .23 : .55;
    const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad * .6, y1 = Math.max(...ys) + pad * .6, s = Math.min(W / (x1 - x0), H / (y1 - y0) * .97);
    const P = ([x, y]) => [+(W / 2 + (x - (x0 + x1) / 2) * s).toFixed(1), +(H / 2 - (y - (y0 + y1) / 2) * s / .97).toFixed(1)];
    const line = spline([...all, HOME].map(a => P([a[2], a[3]])));
    svg.innerHTML = (r.near ? '' : `<polyline class="coast" points="${COAST.map(P).join(' ')}"/><text class="sea" x="${W - 8}" y="${P([0, key === 'south' ? 14.6 : 14.4])[1]}" text-anchor="end">బంగాళాఖాతం</text>`) +
      `<path class="route-bed" d="${line}"/><path class="route" pathLength="1" d="${line}"/>` +
      all.map((a, i) => { const [x, y] = P([a[2], a[3]]), q = a[4]; return `<g class="stop" data-i="${i}"><circle cx="${x}" cy="${y}" r="${i ? 6 : 9}"/>${q ? `<text x="${x + q * 13}" y="${y + 5 + (a[5] || 0)}" text-anchor="${q > 0 ? 'start' : 'end'}">${a[0]}</text>` : ''}</g>`; }).join('');
    sign.innerHTML = `<div><h3>${r.title}</h3><ol>${r.stops.map((a, i) => `<li data-i="${i + 1}"><b>${a[0]}</b><span lang="en">${a[1]}</span></li>`).join('')}</ol><p lang="en">${r.note}</p></div>`;
    sign.querySelectorAll('li').forEach(li => { const g = svg.querySelector(`[data-i="${li.dataset.i}"]`); li.onpointerenter = () => g.classList.add('on'); li.onpointerleave = () => g.classList.remove('on'); });
    if (seen) ride();
  };
  const ride = () => { if (!calm) svg.querySelector('.route').animate([{ strokeDasharray: '1', strokeDashoffset: 1 }, { strokeDasharray: '1', strokeDashoffset: 0 }], { duration: 3200, easing: 'cubic-bezier(.5,0,.2,1)' }); };
  const pick = b => { tabs.forEach(t => { t.setAttribute('aria-selected', t === b); t.tabIndex = t === b ? 0 : -1; }); render(b.dataset.ride); };
  tabs.forEach((b, i) => { b.onclick = () => pick(b); b.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); pick(n); } }; });
  pick(tabs[0]);
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { seen = true; ride(); o.disconnect(); } }, { threshold: .35 }).observe(svg);
}
