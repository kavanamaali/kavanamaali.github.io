// Agastya: his grey and orange Honda Hornet, with the name in Telugu where the number plate would be.
// Modelled in code from his own photos. Units are metres; the front points to -z and y = 0 is the road.
import * as THREE from '../vendor/three.module.min.js';

const RIDER = true; // set to false for the bike alone
const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;

// Surfaces. Colours are ordinary sRGB; the page draws unconverted colours, so each material does its own tone curve and encoding.
const LOOK = { // colour, metalness, roughness, glow
  paint: ['#3F434A', 0.2, 0.42], orange: ['#E84A00', 0, 0.38], plastic: ['#1B1C1F', 0, 0.55], rubber: ['#17181A', 0, 0.88], tread: ['#08080A', 0, 1], steel: ['#B9BDC2', 1, 0.3], dark: ['#3A3D42', 0.9, 0.42],
  seat: ['#17181B', 0, 0.72], jacket: ['#24272D', 0, 0.82], panel: ['#3B3F47', 0, 0.78], denim: ['#33435C', 0, 0.9], bag: ['#3A3D44', 0, 0.75], lime: ['#C4DA1E', 0, 0.7], helmet: ['#0E0F12', 0.1, 0.12], band: ['#E8ECEE', 0.2, 0.35], mirror: ['#DfE6EA', 1, 0.05],
  lamp: ['#FF1E12', 0, 0.3, 2.6], amber: ['#FF8A00', 0, 0.3, 0.5], head: ['#FFF3CF', 0, 0.2, 2.2], reflector: ['#B3150D', 0.2, 0.2, 0.25],
};

const bins = () => { // groups shapes by surface, so the whole bike is one draw call per surface
  const bin = {};
  return {
    put(look, geo) { const g = geo.index ? geo.toNonIndexed() : geo, b = bin[look] ||= [[], []]; for (let i = 0; i < g.attributes.position.array.length; i++) { b[0].push(g.attributes.position.array[i]); b[1].push(g.attributes.normal.array[i]); } },
    build(mats) { const group = new THREE.Group(); for (const look in bin) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bin[look][0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(bin[look][1], 3)); group.add(new THREE.Mesh(g, mats[look])); } return group; },
  };
};
function skin(rings) { // a smooth closed surface through rings of points, with flat ends
  const n = rings[0].length, pos = [], idx = []; rings.forEach(r => r.forEach(p => pos.push(p.x, p.y, p.z)));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  for (const [r, flip] of [[0, 1], [rings.length - 1, 0]]) { const c = rings[r].reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(n), base = pos.length / 3; pos.push(c.x, c.y, c.z); rings[r].forEach(p => pos.push(p.x, p.y, p.z)); for (let j = 0; j < n; j++) { const a = base + 1 + j, b = base + 1 + (j + 1) % n; idx.push(...(flip ? [base, b, a] : [base, a, b])); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // Make sure the surface faces outward whichever way the rings run.
  const c = rings.flat().reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(rings.flat().length), P = g.attributes.position, N = g.attributes.normal; let out = 0; for (let i = 0; i < P.count; i++) out += (P.getX(i) - c.x) * N.getX(i) + (P.getY(i) - c.y) * N.getY(i) + (P.getZ(i) - c.z) * N.getZ(i);
  if (out < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
const smooth = (rows, t) => { // Catmull-Rom through rows of numbers
  const f = t * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(f)), u = f - i, at = k => rows[Math.max(0, Math.min(rows.length - 1, k))];
  return rows[0].map((_, k) => { const [a, b, c, d] = [at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k]]; return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); });
};
// A body made of soft-cornered sections: [x, y, z, half width, half height, squareness, tilt]. Tilt 0 stands upright, PI/2 lies flat.
function loft(rows, steps = 22, seg = 26) {
  return skin(Array.from({ length: steps + 1 }, (_, i) => { const [x, y, z, w, h, n, a] = smooth(rows, i / steps), e = 2 / n; return Array.from({ length: seg }, (_, j) => { const t = j / seg * TAU, c = Math.cos(t), s = Math.sin(t), v = Math.max(h, 1e-4) * Math.sign(s) * Math.abs(s) ** e; return V(x + Math.max(w, 1e-4) * Math.sign(c) * Math.abs(c) ** e, y + v * Math.cos(a), z + v * Math.sin(a)); }); }));
}
function hose(points, radii, steps = 14, seg = 12) { // a tube or limb along a curve, with changing thickness
  const curve = new THREE.CatmullRomCurve3(points.map(p => V(...p)), false, 'centripetal'), R = radii.map(r => [r]), fr = curve.computeFrenetFrames(steps, false);
  return skin(Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps, c = curve.getPoint(t), r = smooth(R.length > 1 ? R : [R[0], R[0]], t)[0]; return Array.from({ length: seg }, (_, j) => { const a = j / seg * TAU; return c.clone().addScaledVector(fr.normals[i], Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r); }); }));
}
const ball = (rx, ry, rz, x, y, z) => new THREE.SphereGeometry(1, 26, 18).scale(rx, ry, rz).translate(x, y, z);
const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
const disc = (r, w, x, y, z) => new THREE.CylinderGeometry(r, r, w, 30).rotateZ(Math.PI / 2).translate(x, y, z);
function panel(points, width, x, tip = 0) { // a side profile, [z, y] points, given thickness and turned outwards by tip
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(p => new THREE.Vector2(...p))), { depth: width, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  const [z0] = points[0]; return g.translate(-z0, 0, -width / 2).rotateY(-Math.PI / 2 + tip).translate(x, 0, z0);
}

function plateTexture() {
  const c = document.createElement('canvas'); c.width = 920; c.height = 460; const g = c.getContext('2d'), rr = (x, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, x, 920 - 2 * x, 460 - 2 * x, r); g.fill(); };
  rr(0, 34, '#0C0D0F'); rr(12, 26, '#F7F7F2'); rr(24, 18, '#1A1B1E'); rr(31, 14, '#F7F7F2');
  g.fillStyle = '#141518'; g.textAlign = 'center'; g.font = '800 300px "Anek Telugu", sans-serif';
  // Centre the ink, not the line: the letters stacked under స hang well below it.
  const name = 'అగస్త్య', m = g.measureText(name), up = m.actualBoundingBoxAscent, down = m.actualBoundingBoxDescent, left = m.actualBoundingBoxLeft, right = m.actualBoundingBoxRight, k = Math.min(800 / (left + right), 372 / (up + down));
  g.setTransform(k, 0, 0, k, 460 + (left - right) / 2 * k, 230 + (up - down) / 2 * k); g.fillText(name, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function studio(renderer) { // what the paint and metal reflect: open sky, a low sun ahead, dark road below
  const s = new THREE.Scene(), add = (g, c, k, x, y, z) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec3 d; void main(){ float h=d.y; vec3 c = h>0.0 ? mix(vec3(0.95,0.85,0.72), vec3(0.38,0.44,0.52), smoothstep(0.0,0.7,h)) : mix(vec3(0.20,0.18,0.16), vec3(0.03), smoothstep(0.0,-0.35,h)); gl_FragColor=vec4(c,1.0); }' })));
  add(new THREE.CircleGeometry(3, 24), '#FFE2A8', 14, 5, 6, -14); add(new THREE.PlaneGeometry(9, 4), '#FFFFFF', 1.1, -9, 9, 8);
  const gen = new THREE.PMREMGenerator(renderer), t = gen.fromScene(s, 0.02).texture; gen.dispose(); return t;
}

export function createBike(U, renderer) {
  const bike = new THREE.Group(), lean = new THREE.Group(), envMap = studio(renderer), mats = {}; bike.add(lean);
  const finish = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', 'vec3 q = gl_FragColor.rgb; q = clamp(q*(2.51*q+0.03)/(q*(2.43*q+0.59)+0.14), 0.0, 1.0); gl_FragColor = sRGBTransferOETF(vec4(q, gl_FragColor.a));'); }; return m; };
  for (const [name, [color, metalness, roughness, glow = 0]] of Object.entries(LOOK)) mats[name] = finish(new THREE.MeshStandardMaterial({ color, metalness, roughness, envMap, emissive: glow ? color : '#000000', emissiveIntensity: glow }));
  const sky = new THREE.HemisphereLight('#FFFFFF', '#2A2724', 1.1), sun = new THREE.DirectionalLight('#FFE0A6', 2.6), fill = new THREE.DirectionalLight('#FFFFFF', 1.5);
  sun.position.set(3, 4, -6); fill.position.set(-3, 5, 6); bike.add(sky, sun, sun.target, fill, fill.target);

  const b = bins(), put = b.put, REAR = 0.67, FRONT = -0.675, R = 0.315;
  // Tank, seat and tail
  put('paint', loft([[0, 0.74, 0.14, 0.085, 0.045, 2.6, 0], [0, 0.785, 0.04, 0.125, 0.085, 2.7, 0], [0, 0.80, -0.14, 0.15, 0.105, 2.7, 0], [0, 0.785, -0.30, 0.145, 0.1, 2.6, 0], [0, 0.755, -0.43, 0.1, 0.07, 2.4, 0]]));
  put('steel', disc(0.032, 0.012, 0, 0, 0).rotateZ(Math.PI / 2).translate(0, 0.908, -0.17)); // fuel cap
  put('seat', loft([[0, 0.845, 0.76, 0.075, 0.018, 3, 0], [0, 0.835, 0.60, 0.115, 0.032, 3, 0], [0, 0.80, 0.44, 0.12, 0.036, 3, 0], [0, 0.755, 0.28, 0.125, 0.04, 3, 0], [0, 0.752, 0.12, 0.085, 0.036, 3, 0]]));
  put('paint', loft([[0, 0.655, 0.16, 0.10, 0.05, 2.8, 0], [0, 0.705, 0.40, 0.115, 0.052, 2.8, 0], [0, 0.765, 0.64, 0.10, 0.045, 2.8, 0], [0, 0.795, 0.80, 0.07, 0.03, 2.6, 0], [0, 0.805, 0.88, 0.035, 0.012, 2.4, 0]]));
  put('plastic', loft([[0, 0.72, 0.60, 0.07, 0.03, 3, 0], [0, 0.735, 0.78, 0.055, 0.028, 3, 0], [0, 0.66, 0.88, 0.035, 0.03, 3, 0.9], [0, 0.52, 0.965, 0.03, 0.014, 3, 1.3], [0, 0.40, 1.02, 0.045, 0.008, 3, 1.4]])); // the long tail that carries the plate
  put('plastic', loft([[0, 0.34, 0.14, 0.12, 0.16, 3.4, 0], [0, 0.35, -0.08, 0.135, 0.19, 3.4, 0], [0, 0.36, -0.30, 0.11, 0.16, 3.2, 0]])); // engine
  put('dark', loft([[0, 0.25, 0.10, 0.1, 0.06, 3, 0], [0, 0.20, -0.1, 0.11, 0.055, 3, 0], [0, 0.27, -0.33, 0.07, 0.05, 3, 0]])); // belly pan
  for (const s of [-1, 1]) {
    put('orange', panel([[-0.18, 0.72], [-0.46, 0.64], [-0.34, 0.585], [-0.22, 0.50], [-0.285, 0.625]], 0.02, s * 0.185, s * -0.16)); // wide flash on the tank shroud
    put('plastic', panel([[-0.06, 0.70], [-0.45, 0.68], [-0.40, 0.56], [-0.18, 0.50], [0.02, 0.56]], 0.03, s * 0.158, s * -0.1));
    put('orange', panel([[0.24, 0.655], [0.11, 0.70], [-0.14, 0.785], [-0.19, 0.755], [0.08, 0.675], [0.22, 0.635]], 0.008, s * 0.137));
    put('orange', panel([[0.84, 0.80], [0.66, 0.775], [0.46, 0.722], [0.48, 0.705], [0.68, 0.755], [0.83, 0.785]], 0.008, s * 0.097, s * 0.1));
    put('plastic', hose([[s * 0.1, 0.80, 0.42], [s * 0.135, 0.855, 0.60], [s * 0.125, 0.87, 0.78], [s * 0.05, 0.868, 0.86]], [0.013])); // grab rail
    put('dark', hose([[s * 0.095, R, REAR], [s * 0.1, 0.345, 0.42], [s * 0.095, 0.37, 0.12]], [0.024, 0.032, 0.036])); // swingarm
    put('steel', hose([[s * 0.1, 0.52, -0.565], [s * 0.1, 0.92, -0.375]], [0.021])); put('plastic', hose([[s * 0.1, 0.27, FRONT - 0.01], [s * 0.1, 0.56, -0.545]], [0.032, 0.029])); // fork
    put('plastic', hose([[0, 0.955, -0.36], [s * 0.12, 0.975, -0.35], [s * 0.24, 1.02, -0.325], [s * 0.37, 1.015, -0.265]], [0.012])); put('rubber', hose([[s * 0.265, 1.02, -0.315], [s * 0.385, 1.013, -0.258]], [0.019])); // bars and grips
    put('steel', hose([[s * 0.24, 1.01, -0.35], [s * 0.32, 1.0, -0.36], [s * 0.39, 0.995, -0.32]], [0.006]));
    put('plastic', hose([[s * 0.23, 1.02, -0.325], [s * 0.27, 1.12, -0.34], [s * 0.335, 1.185, -0.35]], [0.007])); put('plastic', ball(0.075, 0.043, 0.02, s * 0.375, 1.2, -0.358)); put('mirror', ball(0.068, 0.036, 0.006, s * 0.375, 1.2, -0.339));
    put('plastic', hose([[s * 0.04, 0.70, 0.84], [s * 0.15, 0.695, 0.865]], [0.008])); put('amber', ball(0.032, 0.02, 0.022, s * 0.175, 0.695, 0.868));
    put('dark', hose([[s * 0.1, 0.42, 0.14], [s * 0.15, 0.36, 0.20], [s * 0.16, 0.44, 0.44]], [0.016])); put('rubber', hose([[s * 0.16, 0.345, 0.08], [s * 0.25, 0.345, 0.075]], [0.014]));
  }
  put('plastic', loft([[0, 0.86, -0.36, 0.11, 0.08, 2.6, 0], [0, 0.85, -0.47, 0.12, 0.11, 2.4, 0], [0, 0.80, -0.58, 0.07, 0.07, 2.2, 0]])); put('head', ball(0.07, 0.07, 0.03, 0, 0.80, -0.585));
  put('paint', new THREE.CylinderGeometry(R + 0.025, R + 0.025, 0.12, 22, 1, true, -0.45, 1.8).rotateZ(Math.PI / 2).translate(0, R, FRONT));
  put('dark', hose([[0.06, 0.24, -0.28], [0.13, 0.19, -0.05], [0.165, 0.235, 0.16]], [0.024])); // exhaust: pipe, can, cap and outlet on the right side
  put('dark', loft([[0.172, 0.245, 0.17, 0.034, 0.045, 2.6, 0], [0.18, 0.285, 0.30, 0.046, 0.066, 2.8, 0], [0.19, 0.35, 0.50, 0.05, 0.072, 2.8, 0], [0.196, 0.40, 0.66, 0.042, 0.058, 2.6, 0]]));
  put('steel', loft([[0.196, 0.398, 0.655, 0.045, 0.061, 2.6, 0], [0.197, 0.407, 0.69, 0.04, 0.054, 2.6, 0]], 4)); put('tread', ball(0.021, 0.021, 0.006, 0.197, 0.407, 0.692));
  put('steel', panel([[0.28, 0.335], [0.50, 0.41], [0.52, 0.36], [0.30, 0.275]], 0.006, 0.238));
  // X-shaped tail lamp
  put('plastic', loft([[0, 0.765, 0.80, 0.1, 0.05, 3, 0], [0, 0.762, 0.875, 0.088, 0.044, 3, 0]], 4)); for (const s of [-1, 1]) for (const u of [-1, 1]) put('lamp', box(0.082, 0.014, 0.012, s * 0.041, 0.762 + u * 0.018, 0.882, 0, 0, s * u * 0.44));
  put('reflector', box(0.07, 0.022, 0.008, 0, 0.435, 1.022, -0.15));
  // His tail bag with the lime-green rain cover, strapped to the back seat
  put('bag', loft([[-0.235, 0.975, 0.69, 0.001, 0.06, 2, 0], [-0.225, 0.975, 0.69, 0.02, 0.11, 2.2, 0]].map(r => r), 2));
  const roll = (r0, l, y, z) => skin([[-1, 0.55], [-0.97, 0.82], [-0.88, 0.96], [-0.5, 1], [0, 1.02], [0.5, 1], [0.88, 0.96], [0.97, 0.82], [1, 0.55]].map(([x, k]) => Array.from({ length: 30 }, (_, j) => { const a = j / 30 * TAU, r = r0 * k * (1 + 0.025 * Math.sin(a * 3 + x * 4)); return V(x * l / 2, y + Math.sin(a) * r * 0.94, z + Math.cos(a) * r); })));
  put('bag', roll(0.135, 0.44, 0.99, 0.68)); put('lime', new THREE.SphereGeometry(1, 30, 14, 0, TAU, 0, 1.35).scale(0.222, 0.075, 0.14).translate(0, 1.058, 0.68));
  for (const s of [-0.12, 0.12]) put('plastic', new THREE.TorusGeometry(0.142, 0.006, 8, 34).rotateY(Math.PI / 2).translate(s, 0.993, 0.68)); put('steel', box(0.03, 0.022, 0.008, 0.12, 1.0, 0.826)); put('steel', box(0.03, 0.022, 0.008, -0.12, 1.0, 0.826));

  if (RIDER) {
    const flat = Math.PI / 2;
    put('jacket', loft([[0, 0.83, 0.20, 0.165, 0.125, 2.5, flat], [0, 0.95, 0.175, 0.158, 0.115, 2.5, flat], [0, 1.10, 0.115, 0.172, 0.118, 2.5, flat], [0, 1.26, 0.045, 0.2, 0.122, 2.5, flat], [0, 1.37, 0.0, 0.185, 0.1, 2.4, flat], [0, 1.435, -0.02, 0.085, 0.07, 2.2, flat]], 30, 30));
    put('panel', ball(0.135, 0.07, 0.03, 0, 1.32, 0.108)); put('band', hose([[-0.155, 1.243, 0.147], [-0.085, 1.236, 0.176], [0, 1.233, 0.184], [0.085, 1.236, 0.176], [0.155, 1.243, 0.147]], [0.0075], 18, 8)); // shoulder panel and reflective strip
    put('jacket', hose([[0, 1.42, -0.015], [0, 1.475, -0.03]], [0.073, 0.066]));
    put('helmet', ball(0.122, 0.138, 0.148, 0, 1.6, -0.05)); put('helmet', ball(0.112, 0.07, 0.13, 0, 1.525, -0.07)); put('helmet', loft([[0, 1.67, 0.03, 0.05, 0.02, 2.6, 0], [0, 1.655, 0.10, 0.042, 0.011, 2.6, 0], [0, 1.64, 0.125, 0.03, 0.005, 2.6, 0]], 8));
    put('reflector', box(0.05, 0.012, 0.01, 0, 1.512, 0.062)); put('mirror', ball(0.105, 0.05, 0.05, 0, 1.605, -0.155));
    for (const s of [-1, 1]) {
      put('jacket', hose([[s * 0.15, 1.355, 0.0], [s * 0.225, 1.31, -0.005], [s * 0.315, 1.15, -0.04], [s * 0.345, 1.085, -0.10], [s * 0.325, 1.035, -0.245]], [0.072, 0.07, 0.056, 0.053, 0.037], 20, 16));
      put('panel', ball(0.058, 0.05, 0.062, s * 0.215, 1.335, 0.0)); put('panel', ball(0.04, 0.045, 0.04, s * 0.342, 1.10, -0.055)); // armour
      put('seat', ball(0.04, 0.034, 0.055, s * 0.325, 1.022, -0.285));
      put('denim', hose([[s * 0.085, 0.855, 0.22], [s * 0.15, 0.825, 0.06], [s * 0.2, 0.775, -0.12], [s * 0.212, 0.72, -0.165], [s * 0.208, 0.58, -0.07], [s * 0.2, 0.43, 0.04]], [0.098, 0.088, 0.07, 0.066, 0.058, 0.046], 24, 16));
      put('seat', loft([[s * 0.205, 0.44, 0.045, 0.045, 0.06, 2.4, Math.PI / 2], [s * 0.205, 0.39, 0.04, 0.046, 0.075, 2.6, Math.PI / 2], [s * 0.207, 0.355, 0.0, 0.047, 0.13, 2.8, Math.PI / 2], [s * 0.207, 0.335, -0.01, 0.045, 0.13, 2.8, Math.PI / 2]], 10));
    }
  }
  lean.add(b.build(mats));

  const wheel = (wide, back) => {
    const w = bins(), q = Math.PI / 2, r = wide / 2;
    w.put('rubber', new THREE.TorusGeometry(R - r, r, 20, 56).rotateY(q)); w.put('dark', new THREE.CylinderGeometry(R - r * 1.5, R - r * 1.5, wide * 0.72, 48, 1, true).rotateZ(q));
    for (const s of [-1, 1]) { w.put('dark', new THREE.TorusGeometry(R - r * 1.55, 0.008, 8, 48).rotateY(q).translate(s * wide * 0.36, 0, 0)); w.put('orange', new THREE.TorusGeometry(R - r * 1.38, 0.0035, 6, 48).rotateY(q).translate(s * wide * 0.41, 0, 0)); }
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) w.put('dark', new THREE.BoxGeometry(0.03, R - r * 1.6, 0.018).translate(0, (R - r * 1.6) / 2, 0).rotateX(s * 0.16 + i / 5 * TAU));
    w.put('dark', disc(0.045, wide, 0, 0, 0)); w.put('steel', new THREE.RingGeometry(0.06, back ? 0.11 : 0.138, 36).rotateY(q).translate(wide * 0.5 + 0.012, 0, 0)); w.put('steel', new THREE.RingGeometry(0.06, back ? 0.11 : 0.138, 36).rotateY(-q).translate(wide * 0.5 + 0.008, 0, 0));
    for (let i = 0; i < 26; i++) for (const s of [-1, 1]) { const a = s * 0.5, g = new THREE.BoxGeometry(wide * 0.42, 0.004, 0.007).rotateY(s * 0.55).translate(0, r + 0.0005, 0).rotateZ(-a).translate(0, R - r, (s * 0.5) * 0.03); w.put('tread', g.rotateX((i + (s > 0 ? 0.5 : 0)) / 26 * TAU)); } // tread grooves
    return w.build(mats);
  };
  const rear = wheel(0.14, true), front = wheel(0.1); rear.position.set(0, R, REAR); front.position.set(0, R, FRONT); lean.add(rear, front);

  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.155), finish(new THREE.MeshStandardMaterial({ map: plateTexture(), transparent: true, roughness: 0.45, metalness: 0, envMap, emissive: '#FFFFFF', emissiveIntensity: 0.32 })));
  plate.material.emissiveMap = plate.material.map; plate.position.set(0, 0.55, 1.03); plate.rotation.x = -0.2; lean.add(plate);

  // Tail lamp glow, headlamp light on the road, and a soft shadow: flat cards with a round falloff
  const card = (w, h, frag, add) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: U,
    vertexShader: 'varying vec2 q; void main(){ q=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uSky; varying vec2 q; void main(){ float night = 1.0 - smoothstep(0.12, 0.5, dot(uSky, vec3(0.3,0.59,0.11))), d = max(0.0, 1.0 - dot(q,q)); ${frag} }` }));
  const shade = card(0.95, 2.3, 'gl_FragColor = vec4(0.015,0.015,0.02, 0.75*d);'); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.012; bike.add(shade);
  const tail = card(0.6, 0.42, 'gl_FragColor = vec4(1.0,0.12,0.06, d*d*(0.12 + 0.5*night));', true); tail.position.set(0, 0.762, 0.9); lean.add(tail);
  const beam = card(4.2, 11, 'float f = (q.y+1.0)*0.5, w = mix(0.12, 0.95, f); gl_FragColor = vec4(1.0,0.93,0.72, smoothstep(w, w*0.25, abs(q.x))*smoothstep(0.0,0.1,f)*pow(1.0-f,1.4)*0.9*night);', true); beam.rotation.x = -Math.PI / 2; beam.position.set(0, 0.014, -6.2); bike.add(beam);

  return { group: bike, plate,
    light(s, glow) { // the bike takes on the colour of the sky it rides under
      const lum = s.r * 0.3 + s.g * 0.59 + s.b * 0.11, day = THREE.MathUtils.smoothstep(lum, 0.05, 0.6); sky.color.copy(s).convertSRGBToLinear().lerp(WHITE, 0.35); sky.intensity = 0.5 + day; sun.color.copy(glow).convertSRGBToLinear(); sun.intensity = 1.6 + 1.8 * day; fill.intensity = 0.7 + 0.7 * day;
      for (const k in mats) mats[k].envMapIntensity = 0.4 + 0.5 * day;
    },
    pose(angle, spin) { lean.rotation.z = angle; rear.rotation.x = front.rotation.x = -spin / R; } };
}
const WHITE = new THREE.Color(1, 1, 1);
