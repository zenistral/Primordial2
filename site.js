{
const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

// Names and colors come from the mod (Modules.java, LivingSky.java).
const SKIES = [['Aurora', '#4dffc3', '#8a5cff'], ['Nebula', '#ff6fae', '#5a3dff'], ['Black hole', '#ffb25a', '#d0401e'], ['Liquid light', '#ff5ca8', '#5c4dff'],
  ['Synthwave', '#ff4fa3', '#6a35ff'], ['Galaxy', '#ffc9a0', '#5b7bff'], ['Thunderstorm', '#9fc2ff', '#5a6f95'], ['Sakura dusk', '#ff9ec2', '#7a5cff'],
  ['Ringed planet', '#f2b27a', '#6f86ff'], ['Hyperspace', '#8fd0ff', '#4a5cff'], ['Blood moon', '#ff5a3c', '#8a1420'], ['Deep sea', '#4fe0ff', '#0b5fae']];
const SKY_CALLS = ['aurora', 'nebula', 'horizonOfEvents', 'strands', 'synth', 'galaxy', 'tempest', 'dusk', 'planet', 'warp', 'bloodMoon', 'abyssal'];
const CASTS = [['Arcane circle', 'arcane', '#ffb25a', '#ff5ca8'], ['Frost bloom', 'frost', '#9fe8ff', '#5b7bff'], ['Liquid', 'liquid', '#ff7aa8', '#b699ff'], ['Lotus', 'lotus', '#ffb3cf', '#ff9256'],
  ['Portal', 'vortex', '#56dfff', '#7a5cff'], ['Storm', 'storm', '#9fc2ff', '#7a5cff'], ['Ember ring', 'ember', '#ff9256', '#d0401e'], ['Galaxy', 'galaxy', '#ffc9a0', '#5b7bff'], ['Ground crack', 'crack', '#ff7aa8', '#ff9256']];
const WINGS = [['Butterfly', 'butterfly'], ['Phoenix', 'phoenix'], ['Crystal', 'crystal'], ['Seraph blades', 'seraph'], ['Aurora veil', 'veil'], ['Cosmic', 'cosmic']];
const PANES = [['Looks', 'looks', 'Ten ready-made setups. Each one is saved as its own profile, so yours stay as they are.'],
  ['World', 'visuals', 'Skies, weather and blocks. Click a box to turn a module on, or its name for the settings.'],
  ['Player', 'player', 'A live preview of your character that you can drag to turn while you change it.']];

/** Buttons where one is always chosen. */
function choices(root, names, pick, start = 0) {
  root.innerHTML = names.map((n, i) => `<button aria-pressed="${i === start}">${n}</button>`).join('');
  root.addEventListener('click', e => {
    const i = [...root.children].indexOf(e.target);
    if (i < 0) return;
    [...root.children].forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    if (root.scrollWidth > root.clientWidth) root.scrollTo({left: e.target.offsetLeft - root.clientWidth / 2 + e.target.offsetWidth / 2, behavior: still ? 'auto' : 'smooth'});
    pick(i, e);
  });
}

/** A WebGL canvas whose programs compile in the background, so picking a new effect does not freeze the page. */
function stage(canvas, vertex) {
  const g = canvas.getContext('webgl2', {alpha: false, antialias: false, powerPreference: 'high-performance'});
  if (!g) return null;
  const parallel = g.getExtension('KHR_parallel_shader_compile'), cache = {};
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
  g.enableVertexAttribArray(0);
  g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  g.enable(g.BLEND);
  g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  const shader = (type, text) => { const s = g.createShader(type); g.shaderSource(s, text); g.compileShader(s); return s; };
  return {g,
    /** The program once it is ready, null until then. */
    program(key, fragment) {
      let c = cache[key];
      if (!c) {
        c = cache[key] = {p: g.createProgram(), at: {}};
        c.parts = [shader(g.VERTEX_SHADER, '#version 300 es\nprecision highp float;layout(location=0) in vec2 q;' + vertex), shader(g.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp int;out vec4 o;uniform float T;uniform vec3 A,B;\n' + fragment())];
        c.parts.forEach(s => g.attachShader(c.p, s));
        g.linkProgram(c.p);
        if (parallel) return null;
      }
      if (!c.ready) {
        if (parallel && !g.getProgramParameter(c.p, parallel.COMPLETION_STATUS_KHR)) return null;
        if (!g.getProgramParameter(c.p, g.LINK_STATUS)) { if (!c.bad) console.error(key, c.parts.map(s => g.getShaderInfoLog(s)).join('\n')); c.bad = true; return null; }
        c.ready = true;
      }
      g.useProgram(c.p);
      return c;
    },
    set(c, name, ...v) { g['uniform' + v.length + 'f'](c.at[name] ??= g.getUniformLocation(c.p, name), ...v); },
    draw() { g.drawArrays(g.TRIANGLE_STRIP, 0, 4); },
    fit(scale) {
      const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      g.viewport(0, 0, w, h);
      return w / h;
    }};
}

/** Calls draw(time, step) each frame while the canvas is on screen. With reduced motion, only when asked. */
function loop(canvas, draw) {
  let seen = false, last = 0, queued = false;
  const ask = () => { if (!queued && seen) { queued = true; requestAnimationFrame(frame); } };
  function frame(now) {
    queued = false;
    const step = Math.min(.1, (now - last) / 1000);
    last = now;
    if (draw(now / 1000, step) || !still) ask();
  }
  const eye = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; ask(); });
  eye.observe(canvas);
  addEventListener('resize', ask);
  return ask;
}

// The sky
{
  const canvas = $('sky'), s = stage(canvas, 'out vec2 s;void main(){s=q;gl_Position=vec4(q,0,1);}');
  let now = 0, next = null, wipe = 0, from = [0, 0], yaw = 0, pitch = 0, vx = 0, vy = 0, held = null, scale = 0, slow = 0, drops = 0, ask = () => {};
  const fragment = id => () => `in vec2 s;uniform vec2 L,C;uniform float P,R;\n${SKY_GLSL}
void main(){
  float f=max(.8,.6/R);vec3 d=normalize(vec3(s.x*R*f,s.y*f,1.));
  float a=.20+L.y;d.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*d.yz;d.xz=turn(L.x)*d.xz;
  float m=length((s-C)*vec2(R,1.)),e=P*(2.*length(vec2(R,1.))+.5),k=P>=1.?1.:smoothstep(e,e-.5,m);
  if(k<=0.){o=vec4(0);return;}
  vec3 c=1.-exp(-max(${SKY_CALLS[id]}(d,A,B,T),0.)*1.25);
  c+=mix(A,vec3(1),.3)*(1.-k)*step(P,.999)*.7+(hash(vec3(gl_FragCoord.xy,7.))-.5)/200.;
  o=vec4(c*k,k);
}`;
  const paint = (id, t, ratio, p) => {
    const c = s.program(id, fragment(id));
    if (!c) return false;
    s.set(c, 'T', t + 30); s.set(c, 'R', ratio); s.set(c, 'P', p); s.set(c, 'C', ...from);
    s.set(c, 'L', yaw + (ratio > 1 ? .28 : 0), pitch - scrollY / innerHeight * .25);
    s.set(c, 'A', ...rgb(SKIES[id][1])); s.set(c, 'B', ...rgb(SKIES[id][2]));
    s.draw();
    return true;
  };
  choices($('skies'), SKIES.map(x => x[0]), (i, e) => {
    if (next !== null) { now = next; next = null; }
    if (i === now) return;
    const box = canvas.getBoundingClientRect();
    from = [(e.clientX || innerWidth / 2) / box.width * 2 - 1, 1 - ((e.clientY || innerHeight * .8) - box.top) / box.height * 2];
    next = i; wipe = 0;
    document.documentElement.style.setProperty('--glow', SKIES[i][1]);
    ask();
  });
  if (s) {
    canvas.addEventListener('pointerdown', e => { held = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (!held) return;
      vx = (e.clientX - held[0]) * .0022; vy = (e.clientY - held[1]) * .0016;
      yaw -= vx; pitch = Math.min(.7, Math.max(-.12, pitch + vy)); held = [e.clientX, e.clientY];
      ask();
    });
    for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => held = null);
    ask = loop(canvas, (t, step) => {
      const most = Math.min(1.5, devicePixelRatio);
      // Start at about a million pixels and give up sharpness, never smoothness, on slower machines.
      const best = Math.min(most, Math.sqrt(1.1e6 / (canvas.clientWidth * canvas.clientHeight)));
      scale = Math.min(scale || best, best);
      slow = slow * .95 + (step > .026 && step < .09) * .05;
      if (slow > .5 && scale > .5) { scale *= .85; slow = .3; drops++; }
      // A short stall, such as a sky being prepared, is not a slow machine: go back up, but only a few times.
      else if (slow < .01 && scale < best && drops < 6) { scale = best; slow = .3; }
      const ratio = s.fit(scale);
      if (!held) { yaw -= vx *= .94; pitch = Math.min(.7, Math.max(-.12, pitch + (vy *= .94))); }
      const ready = paint(now, t, ratio, 1);
      if (ready) canvas.classList.add('on');
      if (next !== null) {
        const w = still ? 1 : Math.min(1, wipe + step / 1.3);
        if (paint(next, t, ratio, w * w * (3 - 2 * w))) wipe = w;
        if (wipe >= 1) { now = next; next = null; return true; }
      }
      return !ready || next !== null;
    });
  }
}

// The ground: a camera above a floor, with each effect lying flat on it
{
  const HIGH = 3.6, TILT = .66, LENS = 1.95, canvas = $('floor');
  const s = stage(canvas, `uniform vec4 M;uniform float R;out vec2 p,w;void main(){
  float c=cos(M.w),n=sin(M.w);p=q;w=M.xy+mat2(c,n,-n,c)*q*M.z;
  float y=-${HIGH},z=w.y,u=y*${Math.cos(TILT)}+z*${Math.sin(TILT)},d=z*${Math.cos(TILT)}-y*${Math.sin(TILT)};
  gl_Position=vec4(w.x*${LENS}/R,u*${LENS},0.,d);}`);
  let style = 0, live = [], idle = 0, ratio = 2, ask = () => {};
  const GROUND = () => `in vec2 p,w;uniform vec4 G[4];uniform vec3 H[4];
float h(vec2 v){return fract(sin(dot(v,vec2(12.99,78.23)))*43758.5);}
void main(){vec2 b=floor(w),f=fract(w);float px=h(floor(w*8.)),far=smoothstep(9.,1.5,length((w-vec2(0,4.8))*vec2(.5,1.15)));
  vec2 e=min(f,1.-f);float edge=smoothstep(.0,.03+fwidth(w.y),min(e.x,e.y));
  vec3 c=vec3(.19,.25,.15)*(.7+.35*h(b)+.45*px)*(.8+.2*edge);
  vec3 l=vec3(0);for(int i=0;i<4;i++)l+=H[i]*G[i].z*3.6*exp(-dot(w-G[i].xy,w-G[i].xy)*.22);
  o=vec4(mix(vec3(.043,.031,.039),c+l*c.g*.75,far),1.);}`;
  const effect = i => () => `in vec2 p,w;uniform float K,F;\n${ART_GLSL}
void main(){vec4 c=clamp(${CASTS[i][1]}(p,A,B,K,T),0.,4.)*F*smoothstep(1.,.86,max(abs(p.x),abs(p.y)));c.a=min(c.a,1.);o=vec4(1.-exp(-c.rgb*1.35),c.a);}`;
  const ease = x => { x = Math.min(1, Math.max(0, x)); return 1 - (1 - x) ** 3; };
  const cast = (x, z) => { live.push({x, z, i: style, age: 0}); if (live.length > 4) live.shift(); idle = 0; ask(); };
  choices($('casts'), CASTS.map(x => x[0]), i => { style = i; live = []; cast(0, 5); });
  if (s) {
    canvas.addEventListener('pointerdown', e => {
      const box = canvas.getBoundingClientRect(), x = ((e.clientX - box.left) / box.width * 2 - 1) * ratio / LENS, y = (1 - (e.clientY - box.top) / box.height * 2) / LENS;
      const down = y * Math.cos(TILT) - Math.sin(TILT), on = Math.cos(TILT) + y * Math.sin(TILT);
      const reach = down < -.05 ? HIGH / -down : 60;
      cast(Math.max(-9, Math.min(9, x * reach)), Math.min(13, on * reach));
    });
    ask = loop(canvas, (t, step) => {
      ratio = s.fit(Math.min(2, devicePixelRatio));
      const LIFE = 2.4;
      s.g.clearColor(.043, .031, .039, 1); s.g.clear(s.g.COLOR_BUFFER_BIT);
      idle += step;
      if (!still && (idle > 2.6 || !live.length && idle > .3)) cast((Math.random() - .5) * 4 * Math.min(1.4, ratio / 1.6), 4.6 + Math.random() * 1.8);
      const ground = s.program('ground', GROUND);
      if (!ground) return true;
      s.set(ground, 'R', ratio); s.set(ground, 'M', 0, 14, 40, 0);
      let waiting = false;
      live = live.filter(c => c.age < LIFE);
      for (let n = 0; n < 4; n++) {
        const c = live[n], k = c ? c.age / LIFE : 1, fade = c ? Math.min(1, k * 9) * Math.min(1, (1 - k) * 2.2) : 0;
        s.set(ground, `G[${n}]`, c?.x ?? 0, c?.z ?? 0, fade, 0);
        s.set(ground, `H[${n}]`, ...rgb(c ? CASTS[c.i][2] : '#000000'));
      }
      s.draw();
      for (const c of live) {
        const p = s.program('art' + c.i, effect(c.i));
        if (!p) { waiting = true; continue; }
        const k = c.age / LIFE;
        s.set(p, 'R', ratio); s.set(p, 'T', t); s.set(p, 'K', ease(k * 1.25)); s.set(p, 'F', Math.min(1, k * 9) * Math.min(1, (1 - k) * 2.2));
        s.set(p, 'M', c.x, c.z, 2.1 * Math.min(1, .45 + ratio * .4) * (.55 + .45 * ease(k * 1.5)), k * (c.i ? .3 : 1.4));
        s.set(p, 'A', ...rgb(CASTS[c.i][2])); s.set(p, 'B', ...rgb(CASTS[c.i][3]));
        s.draw();
        // With reduced motion an effect is shown as one finished picture.
        c.age = still ? LIFE * .45 : c.age + step;
      }
      return waiting;
    });
    if (still) cast(0, 5.4);
  }
}

// The blocky skyline
{
  const svg = $('hills');
  const draw = () => {
    const w = svg.clientWidth, h = svg.clientHeight, block = Math.max(16, Math.round(w / 74));
    const layer = (base, swing, seed, fill, trees) => {
      let path = `M0 ${h}`, wood = '';
      for (let x = 0, i = 0; x < w; x += block, i++) {
        const y = Math.round((h * base + Math.sin(i * .16 + seed) * swing + Math.sin(i * .37 + seed * 2.3) * swing * .4) / block) * block;
        path += `V${y}H${x + block}`;
        if (trees.includes(i)) wood += `M${x} ${y + 1}v${-3 * block}h${-2 * block}v${-2 * block}h${block}v${-block}h${3 * block}v${block}h${block}v${2 * block}h${-2 * block}v${3 * block}z`;
      }
      return `<path d="${path}V${h}H0z${wood}" fill="${fill}"/>`;
    };
    svg.innerHTML = layer(.24, 34, 1.2, '#17121a', []) + layer(.34, 26, 4.4, '#110c11', [9, 52, 66]) + layer(.46, 14, 2.6, '#0b080a', []);
  };
  const ro = new ResizeObserver(draw);
  ro.observe(svg);
}

// The hourglass in the header runs out as you read
fetch('img/emblem.svg').then(r => r.text()).then(text => {
  const [top, low, glass] = [...text.matchAll(/ d="([^"]+)"/g)].map(m => m[1]);
  $('glass').innerHTML = `<clipPath id="a"><rect id="ra" width="56" height="99"/></clipPath><clipPath id="b"><rect id="rb" width="56" height="99"/></clipPath>
<path d="${top}" fill="#d9b0bb" clip-path="url(#a)"/><path d="${low}" fill="#d9b0bb" clip-path="url(#b)"/><path d="${glass}" fill="#f6edf0" fill-rule="evenodd"/>`;
  const run = () => {
    document.body.classList.toggle('down', scrollY > innerHeight * .8);
    const k = Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
    $('ra').setAttribute('y', 24 + 17 * k);
    $('rb').setAttribute('y', 97 - 19 * k);
  };
  addEventListener('scroll', run, {passive: true});
  run();
}).catch(() => { $('glass').outerHTML = '<img src="img/emblem.svg" alt="" width="20" height="34">'; });

// Wings
{
  const rail = $('rail');
  rail.innerHTML = WINGS.map(([name, file]) => `<figure><div class="frame"><img src="img/wings-${file}.jpg" width="960" height="415" alt="${name} wings on a player, seen in game"></div><figcaption>${name}</figcaption></figure>`).join('');
  const move = by => rail.scrollBy({left: by * (rail.firstChild.offsetWidth + 20), behavior: still ? 'auto' : 'smooth'});
  $('prev').onclick = () => move(-1);
  $('next').onclick = () => move(1);
  rail.addEventListener('keydown', e => { const by = {ArrowLeft: -1, ArrowRight: 1}[e.key]; if (by) { e.preventDefault(); move(by); } });
}

// Menu pictures
{
  const show = i => { [...$('panes').children].forEach((p, n) => { p.classList.toggle('on', n === i); p.ariaHidden = n !== i; }); $('note').textContent = PANES[i][2]; };
  $('panes').innerHTML = PANES.map(([name, file]) => `<img src="img/menu-${file}.jpg" alt="The ${name} page of the compact menu">`).join('');
  choices($('tabs'), PANES.map(p => p[0]), show);
  show(0);
  const tilt = $('tilt');
  if (!still) $('menu').addEventListener('pointermove', e => {
    const box = tilt.getBoundingClientRect(), lean = v => Math.max(-1, Math.min(1, v));
    tilt.style.setProperty('--x', lean((e.clientX - box.left) / box.width * 2 - 1));
    tilt.style.setProperty('--y', lean((e.clientY - box.top) / box.height * 2 - 1));
  });
}
}
