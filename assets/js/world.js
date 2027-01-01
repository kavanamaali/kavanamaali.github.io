// The road through the eight books. Every hill is a ribbon whose ridge is a line of his own prose.
import * as THREE from '../vendor/three.module.min.js';
import { createBike } from './bike.js';

const LINES = [
  'ఒక ప్రయాణంలో పుట్టిన చిన్ని ఆలోచన, ఒక ప్రయాణం కథగా మారిన రచన ఈ నీలకురింజి. నా వరకూ ఇదొక హృద్యమైన మజిలీ. రాస్తున్నంతసేపూ నన్ను నాకు కానుకిచ్చిన నవల.',
  'పదానికీ పదానికీ మధ్య తప్పిపోతూ, వాక్యానికీ వాక్యానికీ మధ్య నాకు నేను దొరికే అవ్యక్తానుభూతి అనేది నా సమాధానం. మరి ప్రశ్న! పుస్తకాలు చదివితే ఏం వస్తుందిరా?',
  'ఎన్నో ప్రక్రియలు, ఎందరో అక్షరశిల్పులు, ఎంతో సాహిత్యం, చిన్ని జీవితం. ఇదే నా ప్రపంచం. ఆ సాహిత్యంతోనే నన్ను నేను నిర్మించుకుంటాను.',
  'ఈ నవల ఓ పూలదండ. పూలు మనుషులు, ప్రేమే దారం. ప్రేమలో గాఢతతో పాటు పరిణతి ఉండాలని.. ప్రేమలో గెలుపోటములుండవు. ప్రేమించగలగటమే ఓ గెలుపని..',
  'నేను చూసిన మనుషులు, నన్ను కదిలించిన మనస్తత్వాలు, నన్ను మలిచిన సంఘటనలు ఇవే. అక్షరాలలో నేను దాచుకున్న బాల్యపు గురుతులు. ఇవి నా మనసు నేసిన కథలు.',
  'జీవితమే పాఠశాలగా సాగిన నా కలానికి ఈ రచన ఒక ప్రయోగశాల. చివరగా ఒక్క మాట. ఇది ఆరంభం మాత్రమే. రాయడం ఎలాగో నేర్చుకోవడానికి రాసాను.',
  'నేను కక్కిన వాక్యాలు, నేను చెక్కిన వ్యక్తీకరణలు, ఈ వ్యథలు, ఈ రచనలు ఇవన్నీ నేనే. నేను కానిదేదీ నా నుండి రాదు. నన్ను కాదన్నవారితో నాకు లెక్కే లేదు.',
  'ఎంతో కాలం నుండి నాలోనే మిగిలిపోయిన ప్రశ్నలకి ఈ పుస్తకాలు అక్షరరూపాలు.. నా ప్రతీ పుస్తకాన్ని ఒక వాక్యంలో దాచుకోవడం నా అలవాటు.',
];
const ROWS = LINES.length, STEP = 30; // world units between two chapters, and between two milestones

const COMMON = /* glsl */`
  uniform float uCam;
  float roadX(float w){ return 5.0*sin(w*0.035) + 2.5*sin(w*0.013+1.0); }
  float hash(float n){ return fract(sin(n*127.1)*43758.5453); }
  float noise(float x){ float i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(hash(i),hash(i+1.0),f); }`;
const road = w => 5 * Math.sin(w * 0.035) + 2.5 * Math.sin(w * 0.013 + 1);
const slope = w => 0.175 * Math.cos(w * 0.035) + 0.0325 * Math.cos(w * 0.013 + 1), bend = w => -0.006125 * Math.sin(w * 0.035) - 0.0004225 * Math.sin(w * 0.013 + 1);

function textTexture(small) {
  const h = small ? 64 : 112, c = document.createElement('canvas');
  c.width = small ? 2048 : 4096; c.height = h * ROWS;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = `${h * 0.56}px "Tiro Telugu"`;
  LINES.forEach((l, i) => { let x = 0; while (x < c.width) { g.fillText(l, x, h * (i + 0.5)); x += g.measureText(l + '   ').width; } });
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = small ? 4 : 8;
  return { t, aspect: c.width / h };
}

// A milestone face: the book's number in the yellow cap, its title and year below.
function stoneTexture(number, title, year) {
  const W = 512, H = 832, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), font = px => { g.font = `800 ${px}px "Anek Telugu", sans-serif`; };
  g.fillStyle = '#FBFBF7'; g.fillRect(0, 0, W, H); g.fillStyle = '#FFB915'; g.fillRect(0, 0, W, 350);
  g.fillStyle = '#1D1C19'; g.textAlign = 'center';
  font(54); if (number !== '…') g.fillText('పుస్తకం', W / 2, 118); font(230); g.fillText(number, W / 2, 318);
  const room = year ? 325 : 430; if (year) { font(/\d/.test(year) ? 124 : 104); g.fillText(year, W / 2, 788); } // a year, or a word such as త్వరలో for a book still to come
  let px = 104, lines; // the largest size at which every line fits
  for (; px > 40; px -= 4) { font(px); lines = title.split(/\s+/).reduce((a, w) => { const t = a.length ? a.at(-1) + ' ' + w : w; if (a.length && g.measureText(t).width <= W - 56) a[a.length - 1] = t; else a.push(w); return a; }, []); if (lines.length * px * 1.28 <= (year ? 300 : 380) && lines.every(l => g.measureText(l).width <= W - 56)) break; }
  lines.forEach((l, i) => g.fillText(l, W / 2, 350 + (room - lines.length * px * 1.28) / 2 + px * (1.02 + i * 1.28)));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t;
}

export function createWorld(canvas, chapters, { still }) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // colours are authored and shown as-is
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 1.75));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
  const rgb = h => { const n = parseInt(h.slice(1), 16); return new THREE.Color((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
  const pal = chapters.map(c => ({ sky: rgb(c.sky), ink: rgb(c.ink), sun: rgb(c.sun) }));
  const U = { uCam: { value: 0 }, uRise: { value: still ? 1 : 0 }, uSky: { value: pal[0].sky.clone() }, uInk: { value: pal[0].ink.clone() }, uSun: { value: pal[0].sun.clone() } };
  const { t: tex, aspect } = textTexture(small);

  // Hills
  const N = small ? 20 : 26, SEG = small ? 110 : 170, GAP = small ? 6.6 : 5.4;
  const pos = new Float32Array(N * (SEG + 1) * 2 * 3), idx = [];
  for (let r = 0, k = 0; r < N; r++) for (let s = 0; s <= SEG; s++) for (let t = 0; t < 2; t++) {
    pos[k++] = s / SEG * 2 - 1; pos[k++] = t; pos[k++] = r;
    if (s < SEG && t === 0) { const a = (r * (SEG + 1) + s) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const hillGeo = new THREE.BufferGeometry(); hillGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); hillGeo.setIndex(idx);
  const hills = new THREE.Mesh(hillGeo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...U, uTex: { value: tex } },
    vertexShader: COMMON + /* glsl */`
      uniform float uRise; varying float vTop, vY, vX, vDepth, vId;
      void main(){
        float span = ${(N * GAP).toFixed(1)}, raw = position.z*${GAP.toFixed(1)} - uCam;
        float depth = mod(raw, span) + 5.0; float id = position.z - ${N.toFixed(1)}*floor(raw/span);
        float w = uCam + depth, x = position.x*(16.0 + depth*1.5), rx = roadX(w);
        float s = hash(id)*900.0;
        float n = noise(x*0.045+s)*0.62 + noise(x*0.11+s*1.7)*0.28 + noise(x*0.31+s*2.3)*0.1;
        float amp = (2.5 + depth*0.17) * smoothstep(7.0, 34.0, depth);
        float valley = smoothstep(2.6, 20.0 + depth*0.12, abs(x-rx));
        float rise = smoothstep(0.0, 1.0, clamp(uRise*2.0 - depth/span, 0.0, 1.0));
        float h = mix(0.45*smoothstep(2.6, 4.0, abs(x-rx)), pow(n, 1.35)*amp*2.0*valley, rise);
        vTop = h; vY = mix(-0.4, h, position.y); vX = x + s; vDepth = depth; vId = id;
        gl_Position = projectionMatrix * viewMatrix * vec4(x, vY, -depth, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSky, uInk; uniform sampler2D uTex; varying float vTop, vY, vX, vDepth, vId;
      void main(){
        float L = 1.15, d = (vTop - vY)/L, band = floor(d);
        vec2 c = vec2(vX/(L*${aspect.toFixed(2)}), d/${ROWS.toFixed(1)});
        float row = mod(vId*3.0 + band, ${ROWS.toFixed(1)});
        float a = textureGrad(uTex, vec2(c.x, (row + fract(d))/${ROWS.toFixed(1)}), dFdx(c), dFdy(c)).r;
        float far = smoothstep(18.0, 135.0, vDepth);
        vec3 fill = mix(mix(uSky, uInk, 0.10), uSky, far);
        float fade = band < 1.0 ? 0.95 : band < 2.0 ? 0.5 : band < 3.0 ? 0.28 : band < 5.0 ? 0.13 : 0.0;
        float ridge = 1.0 - smoothstep(0.0, 0.05 + vDepth*0.0012, vTop - vY);
        vec3 col = mix(fill, uInk, a*fade*mix(0.85, 0.3, far)*smoothstep(0.35, 1.3, vTop));
        gl_FragColor = vec4(mix(col, uInk, ridge*mix(0.35, 0.1, far)*smoothstep(0.1, 0.9, vTop)), 1.0);
      }`,
  }));
  hills.frustumCulled = false; scene.add(hills);

  // Ground and road share one strip-shaped grid
  const strip = (half, y, frag, seg = 120) => {
    const g = new THREE.PlaneGeometry(2, 1, 1, seg);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: COMMON + /* glsl */`
      varying float vU, vW, vDepth;
      void main(){ float t = uv.y*uv.y; float depth = mix(-3.0, 170.0, t); vW = uCam + depth; vU = position.x; vDepth = depth;
        gl_Position = projectionMatrix * viewMatrix * vec4(${half > 50 ? '' : 'roadX(vW) + '}position.x*${half.toFixed(1)}, ${y.toFixed(3)}, -depth, 1.0); }`,
      fragmentShader: `uniform vec3 uSky, uInk; varying float vU, vW, vDepth; void main(){ float far = smoothstep(18.0,135.0,vDepth); ${frag} }` }));
    m.frustumCulled = false; scene.add(m);
  };
  strip(400, -0.02, 'gl_FragColor = vec4(mix(mix(uSky,uInk,0.10), uSky, far), 1.0);', 8);
  strip(2.3, 0.0, /* glsl */`
    float w = fwidth(vU)*1.2, u = abs(vU);
    vec3 c = mix(vec3(0.125,0.13,0.14), vec3(0.17,0.175,0.185), step(0.5, fract(sin(floor(vW*9.0)*12.9+floor(vU*40.0)*78.2)*437.5))*0.35);
    float edge = smoothstep(0.86-w,0.86,u)*(1.0-smoothstep(0.91,0.91+w,u));
    float dash = (1.0-smoothstep(0.03,0.03+w,u))*step(fract(vW/5.0),0.5);
    c = mix(c, vec3(0.98,0.98,0.96), edge*0.85); c = mix(c, vec3(1.0,0.725,0.08), dash);
    gl_FragColor = vec4(mix(c, uSky, far*0.85), 1.0);`);

  // Sun
  const sun = new THREE.Mesh(new THREE.CircleGeometry(15, 72), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform vec3 uSun; void main(){ gl_FragColor = vec4(uSun,1.0); }' }));
  scene.add(sun);

  // Kilometre stones
  const sh = new THREE.Shape(); sh.moveTo(-0.5, 0); sh.lineTo(-0.5, 1.15); sh.absellipse(0, 1.15, 0.5, 0.47, Math.PI, 0, true); sh.lineTo(0.5, 0);
  const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 20 });
  const face = tex => new THREE.ShaderMaterial({ uniforms: { ...U, uFace: { value: tex } },
    vertexShader: 'varying vec3 vP, vN; varying float vD; void main(){ vP=position; vN=normal; vec4 p=modelViewMatrix*vec4(position,1.0); vD=-p.z; gl_Position=projectionMatrix*p; }',
    fragmentShader: /* glsl */`uniform sampler2D uFace; uniform vec3 uSky; varying vec3 vP, vN; varying float vD;
      void main(){ vec2 uv = vec2(vP.x+0.5, clamp(vP.y/1.62,0.01,0.99)); vec3 c = vN.z>0.6 ? texture2D(uFace, uv).rgb : (vP.y>0.96 ? vec3(0.86,0.6,0.04) : vec3(0.74,0.74,0.71));
      c *= mix(0.78,1.0,smoothstep(0.0,0.35,vP.y)); gl_FragColor = vec4(mix(c,uSky,smoothstep(30.0,110.0,vD)),1.0); }` });
  // One milestone per book, at the spot where its chapter begins, then one last stone with his closing line.
  const books = chapters.filter(c => c.title).map((c, i) => [String(i + 1), c.title, c.year]); books.push(['…', 'ఇది ఆరంభం మాత్రమే']);
  const stones = books.map(([n, title, year], i) => { const m = new THREE.Mesh(sg, face(stoneTexture(n, title, year))); m.scale.setScalar(1.4); m.userData = { w: (i + 1) * STEP + 2, side: i % 2 ? -1 : 1 }; scene.add(m); return m; });

  const bike = createBike(U, renderer); bike.group.rotation.order = 'YXZ'; scene.add(bike.group); let spin = 0, lastW = 0;

  const coast = v => THREE.MathUtils.lerp(14, 5, THREE.MathUtils.smoothstep(v, 0, 1)); let target = 0, p = 0, drift = 0, mx = 0, my = 0, live = true, last = 0, t0 = 0, portrait = false;
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false);
    cam.aspect = w / h; portrait = w < h; cam.fov = portrait ? 64 : 48; cam.updateProjectionMatrix();
  };
  const draw = now => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; t0 ||= now;
    if (still) { p = target; drift = coast(p); } else { // Scrolling is the ride. When it stops, the bike coasts a little further and comes to rest.
      const was = p; p += (target - p) * (1 - Math.exp(-dt * 4)); drift = drift * Math.exp(-Math.abs(p - was) * 1.5) + (coast(p) - drift) * (1 - Math.exp(-dt / 5)); U.uRise.value = Math.min(1, (now - t0) / 2600); }
    const z = p * STEP + drift; U.uCam.value = z;
    // Change skies quickly, half way between two books, so text always sits on its own colour.
    const i = Math.min(pal.length - 1, Math.floor(p)), f = THREE.MathUtils.smoothstep(p - i, 0.36, 0.64), a = pal[i], b = pal[Math.min(pal.length - 1, i + 1)];
    U.uSky.value.lerpColors(a.sky, b.sky, f); U.uInk.value.lerpColors(a.ink, b.ink, f); U.uSun.value.lerpColors(a.sun, b.sun, f);
    renderer.setClearColor(U.uSky.value);
    const cx = road(z); cam.position.set(cx + mx * 0.5, 2.5 - my * 0.25, 0); cam.lookAt(road(z + 26) * 0.55 + cx * 0.45, portrait ? 3.6 : 4.2, -26);
    sun.position.set(road(z + 60) * 0.5 + cx * 0.5 + (portrait ? 6 : 3), portrait ? 34 : 17, -160);
    const stand = (m, w, off, side, turn) => { const d = w - z; m.visible = d > 0.5 && d < 170; m.position.set(road(w) + side * off, 0, -d); m.rotation.y = -side * turn; };
    stones.forEach(m => stand(m, m.userData.w, 3.25, m.userData.side, 0.16));
    // Agastya rides ahead on the centre line. He passes the camera on arrival, then keeps his distance.
    const near = THREE.MathUtils.smoothstep(p, 0.15, 0.8), stay = portrait ? THREE.MathUtils.lerp(19, 13, near) : 9.5, come = still ? 1 : 1 - Math.pow(1 - Math.min(1, Math.max(0, (now - t0 - 700) / 3600)), 3);
    const ahead = THREE.MathUtils.lerp(-3, stay, come), w = z + ahead, size = portrait ? 1.75 : 1.22; spin += w - lastW; lastW = w;
    bike.group.visible = ahead > 0.5; bike.group.scale.setScalar(size); bike.group.position.set(road(w), 0, -ahead); bike.plate.scale.setScalar(portrait ? 1.3 : 1.12);
    bike.group.rotation.y = -Math.atan(slope(w)); bike.pose(-bend(w) * 34 + (still ? 0 : Math.sin(now * 0.0012) * 0.006), spin / size); bike.light(U.uSky.value, U.uSun.value);
    renderer.render(scene, cam);
  };
  const loop = now => { if (!live) return; draw(now); if (!still) requestAnimationFrame(loop); };
  size(); requestAnimationFrame(loop);
  addEventListener('resize', () => { size(); if (still) requestAnimationFrame(draw); });
  if (!still && matchMedia('(pointer:fine)').matches) addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const wake = on => { if (on === live) return; live = on; if (on) { last = performance.now(); requestAnimationFrame(loop); } };
  let seen = true; new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(seen && !document.hidden); }).observe(canvas);
  document.addEventListener('visibilitychange', () => wake(seen && !document.hidden));
  return { go(v) { target = v; if (still) requestAnimationFrame(draw); }, jump(v) { p = target = v; } };
}
