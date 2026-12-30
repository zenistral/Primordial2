// The mod's own sky and effect shaders. Source: src/main/resources/assets/primordial/shaders/core
const SKY_GLSL = String.raw`const float PI = 3.14159265, TAU = 6.2831853;

float hash(vec3 p) {
    p = fract(p * .1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
const mat3 TWIST = mat3(0.0, 1.6, 1.2, -1.6, .72, -.96, -1.2, -.96, 1.28);
float fbm(vec3 p, int steps) {
    float sum = 0.0, weight = .5;
    for (int i = 0; i < steps; i++) {
        sum += weight * noise(p);
        p = TWIST * p + 3.1;
        weight *= .5;
    }
    return sum;
}
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec3 pale(vec3 c, float k) { return mix(c, vec3(1), k); }

vec3 stars(vec3 d, float t, float amount) {
    vec3 sum = vec3(0);
    for (int i = 0; i < 3; i++) {
        float scale = 60.0 + 55.0 * float(i);
        vec3 p = d * scale, cell = floor(p), at = cell + .3 + .4 * vec3(hash(cell), hash(cell + 7.0), hash(cell + 13.0));
        float seed = hash(cell + 21.0), size = .035 + .11 * pow(hash(cell + 3.0), 5.0);
        // The distance is measured across the line of sight, so stars near a cell's edge stay round.
        float gap = length(at - d * dot(at, d));
        float on = step(1.0 - .055 * amount, seed) * smoothstep(size * 2.4, 0.0, gap);
        sum += on * mix(vec3(.72, .83, 1), vec3(1, .86, .7), hash(cell + 5.0)) * (.65 + .35 * sin(t * (1.0 + 3.0 * hash(cell + 9.0)) + seed * 90.0)) * (1.0 - .25 * float(i));
    }
    return sum;
}

float curtainFold(vec2 p, float t) {
    p += .55 * vec2(sin(p.y * 1.3 + t * .22), sin(p.x * 1.1 - t * .17));
    p += .25 * vec2(sin(p.y * 2.9 - t * .31), cos(p.x * 2.5 + t * .24));
    float a = abs(sin(p.x * .9 + .4 * sin(p.y * .7 + t * .1))), b = abs(sin(p.y * .8 - p.x * .35 + 1.0));
    return pow(1.0 - a, 7.0) + .55 * pow(1.0 - b, 10.0);
}

vec3 aurora(vec3 d, vec3 a, vec3 b, float t) {
    vec3 sky = mix(vec3(.012, .02, .045), b * .07, smoothstep(.0, .8, d.y)) + stars(d, t, 1.0) * .8;
    if (d.y < .02) return sky;
    float jitter = hash(vec3(gl_FragCoord.xy, 1.0));
    vec3 sum = vec3(0);
    for (int i = 0; i < 40; i++) {
        float h = (float(i) + jitter) / 40.0, high = 1.0 + h * 1.5;
        vec2 p = d.xz / (d.y + .16) * high * 1.5;
        float light = curtainFold(p, t) * (.35 + .85 * noise(vec3(p * 5.0, t * .35)));
        float shape = smoothstep(0.0, .07, h) * exp(-h * 3.0);
        sum += mix(mix(pale(a, .35), a, smoothstep(0.0, .12, h)), b, smoothstep(.15, .75, h)) * light * shape;
    }
    return sky + sum * .42 * smoothstep(.02, .28, d.y);
}

vec3 nebula(vec3 d, vec3 a, vec3 b, float t) {
    vec3 p = d * 1.7 + vec3(t * .008, 0, t * .005);
    vec3 bend = vec3(fbm(p + 1.7, 4), fbm(p + 9.2, 4), fbm(p + 5.3, 4)) - .5;
    float n = fbm(p + bend * 2.1, 6), m = fbm(p * 1.6 + bend * 2.9 + 4.0, 6), dark = smoothstep(.42, .62, fbm(p * 1.9 - bend * 1.7 + 8.0, 6));
    vec3 rgb = vec3(.006, .007, .02) + stars(d, t, 1.6) * (1.0 - .5 * dark);
    rgb += b * pow(smoothstep(.30, .85, n), 1.6) * 1.0 + a * pow(smoothstep(.38, .85, m), 2.2) * 1.5;
    rgb += pale(a, .65) * pow(smoothstep(.5, .85, n * .5 + m * .55), 3.0) * 1.5;
    return rgb * (1.0 - .72 * dark) + mix(a, b, .3) * dark * .02;
}

vec3 horizonOfEvents(vec3 d, vec3 a, vec3 b, float t) {
    vec3 at = vec3(0, 0, 0), aim = normalize(vec3(.0, .46, 1.0));
    vec3 side = normalize(cross(vec3(0, 1, 0), aim)), top = cross(aim, side);
    vec3 v = vec3(dot(d, side), dot(d, top), -dot(d, aim));
    vec3 pos = vec3(0, 0, 19), dir = v, light = vec3(0);
    pos.yz = turn(.13) * pos.yz; dir.yz = turn(.13) * dir.yz;
    pos.xy = turn(.26) * pos.xy; dir.xy = turn(.26) * dir.xy;
    float pass = 1.0, h2 = dot(cross(pos, dir), cross(pos, dir));
    float pull = smoothstep(300.0, 90.0, h2);
    bool eaten = false;
    if (v.z < 0.0 && h2 < 300.0) {
        float skip = -dot(pos, dir) - 16.0;
        pos += dir * skip;
        for (int i = 0; i < 110; i++) {
            float r2 = dot(pos, pos), stride = clamp(sqrt(r2) * .12, .05, 1.0);
            dir -= stride * 1.5 * h2 * pull * pos / (r2 * r2 * sqrt(r2));
            vec3 next = pos + dir * stride;
            if (pos.y * next.y < 0.0) {
                vec3 hit = mix(pos, next, pos.y / (pos.y - next.y));
                float r = length(hit.xz);
                if (r > 2.5 && r < 12.0) {
                    vec2 q = turn(14.0 / (r + 1.0) - t * 2.2 / pow(r, 1.2)) * hit.xz;
                    float gas = fbm(vec3(q * 1.1, r * .9), 5), rings = .65 + .35 * sin(r * 6.0 + gas * 7.0);
                    float power = smoothstep(2.5, 3.1, r) * pow(smoothstep(12.0, 3.0, r), 1.7) * (.15 + gas * 1.8) * rings * (1.0 - .6 * hit.x / r);
                    light += pass * mix(pale(a, .85), mix(a, b, smoothstep(4.5, 9.5, r)), smoothstep(2.7, 5.2, r)) * power * 1.8;
                    pass *= 1.0 - min(power * .75, .85);
                }
            }
            pos = next;
            if (dot(pos, pos) < 1.0) { eaten = true; break; }
            if (dot(pos, pos) > 400.0 && dot(pos, dir) > 0.0) break;
        }
    }
    // The bent ray is turned back into a direction, so the stars behind the hole are bent as well.
    dir.xy = turn(-.26) * dir.xy; dir.yz = turn(-.13) * dir.yz;
    vec3 far = normalize(side * dir.x + top * dir.y - aim * dir.z);
    vec3 back = eaten ? vec3(0) : stars(far, t, 1.7) + b * pow(fbm(far * 2.2, 5), 3.0) * .55 + vec3(.006, .006, .016);
    return back * pass + light;
}

vec3 strands(vec3 d, vec3 a, vec3 b, float t) {
    vec3 p = d * 2.1;
    for (int i = 0; i < 3; i++) p += .42 * sin(p.yzx * (1.5 + float(i) * .4) + t * vec3(.11, .14, .09) + float(i) * 2.0);
    float f = noise(p * 1.2 + 4.0) + .5 * noise(p * 2.3 - t * .04), lines = abs(fract(f * 3.6) - .5);
    float core = smoothstep(.045, .0, lines), halo = exp(-lines * 9.0), pool = smoothstep(.86, 1.12, f);
    vec3 rgb = vec3(.008) + b * halo * .42 + a * core * 1.1 + pale(a, .7) * pow(core, 4.0) * .8;
    rgb += mix(b, pale(a, .35), .5 + .5 * sin(f * 24.0 - t)) * pool * .8;
    return rgb * smoothstep(-.35, .25, d.y) + b * exp(-abs(d.y) * 7.0) * .14 + stars(d, t, .5) * .5;
}

vec3 synth(vec3 d, vec3 a, vec3 b, float t) {
    float h = d.y;
    vec3 rgb = mix(mix(a * .95, b * .55, smoothstep(0.0, .28, h)), vec3(.02, .01, .07), smoothstep(.12, .75, h)) + stars(d, t, 1.0) * smoothstep(.12, .5, h);
    vec2 s = vec2(atan(d.x, d.z), h - .20) / .27;
    float r = length(s), stripes = smoothstep(-.06, .06, sin(s.y * 26.0 + t * 1.2) + s.y * 2.6 + .9), disc = smoothstep(1.0, .985, r);
    rgb = mix(rgb, mix(a * 1.15, vec3(1, .87, .35), smoothstep(-.7, .8, s.y)), disc * stripes) + a * exp(-max(r - 1.0, 0.0) * 2.1) * .5 * (1.0 - disc);
    float angle = atan(d.x, d.z), ridge = .045 + .075 * fbm(vec3(vec2(cos(angle), sin(angle)) * 5.0, 2.0), 5) + .02 * sin(angle * 3.0);
    float hill = smoothstep(ridge + .003, ridge - .003, h);
    rgb = mix(rgb, vec3(.03, .01, .08), hill) + pale(a, .3) * exp(-abs(h - ridge) * 170.0);
    if (h < 0.0) {
        vec2 g = d.xz / -h * .5 + vec2(0, t * .8);
        vec2 w = fwidth(g), e = abs(fract(g - .5) - .5) / max(w, 1e-4);
        float wire = max(smoothstep(1.6, .2, e.x), smoothstep(1.6, .2, e.y)) * smoothstep(1.2, .3, max(w.x, w.y));
        rgb = vec3(.02, .008, .05) + pale(a, .2) * wire + a * exp(h * 9.0) * .6;
    }
    return rgb;
}

vec3 galaxy(vec3 d, vec3 a, vec3 b, float t) {
    vec3 q = d;
    q.xy = turn(.75) * q.xy; q.yz = turn(.45) * q.yz;
    float along = atan(q.x, q.z), band = exp(-q.y * q.y * 13.0), centre = exp(-(q.y * q.y * 17.0 + (1.0 - cos(along - .4)) * 2.6));
    float dust = fbm(q * 3.4 + 2.0, 7), lane = smoothstep(.45, .72, fbm(vec3(q.x, q.y * 2.7, q.z) * 3.1 + 7.0, 7)) * exp(-q.y * q.y * 46.0);
    vec3 rgb = vec3(.006, .008, .022) + stars(d, t, 1.0 + 2.6 * band) * (1.0 - .7 * lane);
    rgb += (mix(b, a, dust) * band * pow(dust, 1.7) * 1.05 + pale(mix(a, vec3(1, .8, .55), .5), .3) * centre * (.35 + dust) * .9) * (1.0 - .88 * lane);
    rgb += b * pow(smoothstep(.55, .85, fbm(q * 6.0 + 3.0, 5)), 2.0) * band * 1.2;
    return rgb;
}

vec3 tempest(vec3 d, vec3 a, vec3 b, float t) {
    float h = max(d.y, 0.0) + .16;
    vec2 p = d.xz / h * .55 + vec2(t * .02, t * .012);
    vec3 q = vec3(p, t * .02);
    float w = fbm(q * 1.4, 5), n = fbm(q * 2.0 + w * 2.2, 6), lit = fbm(q * 2.0 + w * 2.2 + vec3(.12, .16, 0), 5);
    float relief = clamp((n - lit) * 3.2 + .5, 0.0, 1.0);
    vec3 rgb = mix(b * .04, mix(b, vec3(.5), .5) * .75, relief * relief) * (.3 + 1.2 * n);
    for (int i = 0; i < 3; i++) {
        float f = float(i), slot = floor(t * .55 + f * .37), age = fract(t * .55 + f * .37), r1 = hash(vec3(slot, f, 1)), r2 = hash(vec3(slot, f, 2));
        if (hash(vec3(slot, f, 3)) < .35) continue;
        float flash = exp(-age * 9.0) * (.55 + .45 * sin(age * 90.0));
        vec2 c = vec2(cos(r1 * TAU), sin(r1 * TAU)) * (.5 + 1.8 * r2);
        rgb += pale(a, .4) * flash * exp(-length(p - c) * 2.2) * (.3 + 2.0 * n * n) * 1.7;
        float bearing = atan(d.x, d.z) - (r1 - .5) * TAU;
        bearing = abs(mod(bearing + PI, TAU) - PI) < 1.0 ? mod(bearing + PI, TAU) - PI : 9.0;
        float path = (fbm(vec3(d.y * 9.0, slot, f), 5) - .5) * .42 + (noise(vec3(d.y * 60.0, slot, f)) - .5) * .025, gap = abs(bearing - path);
        float reach = smoothstep(.0, .02, d.y) * smoothstep(.36 + .2 * r2, .22, d.y);
        rgb += (pale(a, .85) * smoothstep(.005, .001, gap) * 2.2 + a * exp(-gap * 42.0) * .8) * flash * reach;
    }
    return mix(rgb, mix(b, vec3(.3), .6) * .22, exp(-max(d.y, 0.0) * 7.0) * .8);
}

vec3 dusk(vec3 d, vec3 a, vec3 b, float t) {
    float h = max(d.y, 0.0);
    vec3 rgb = mix(mix(pale(a, .35), a * .85, smoothstep(0.0, .22, h)), mix(b * .75, vec3(.10, .08, .24), smoothstep(.4, 1.0, h)), smoothstep(.12, .62, h));
    vec3 aim = normalize(vec3(-.35, .34, 1.0));
    float moon = acos(clamp(dot(d, aim), -1.0, 1.0)) / .20, face = smoothstep(1.0, .97, moon);
    rgb = mix(rgb, mix(vec3(1, .96, .93), pale(a, .55), .35 + .5 * fbm(d * 13.0, 5)), face * .94) + pale(a, .5) * exp(-max(moon - 1.0, 0.0) * 1.8) * .30 * (1.0 - face);
    rgb += stars(d, t, .7) * smoothstep(.35, .8, h) * .8 * (1.0 - face);
    for (int i = 0; i < 5; i++) {
        float f = float(i), base = .05 + f * .075, angle = atan(d.x, d.z);
        vec3 q = vec3(cos(angle), sin(angle), 0) * (3.4 - f * .32) + vec3(0, 0, f * 5.0 + t * .012 * (1.0 + f * .4));
        float top = base + .13 * smoothstep(.36, .74, fbm(q, 6)) + .015 * fbm(q * 4.0, 4) - .02, body = smoothstep(top, top - .012, h) * smoothstep(base - .11, base + .02, h);
        vec3 lit = mix(pale(a, .72), mix(a, b, .35 + f * .12), smoothstep(top, base - .05, h));
        rgb = mix(rgb, lit + pale(a, .85) * exp(-abs(top - h) * 120.0) * .25, body * (.80 - f * .09));
    }
    return rgb;
}

vec3 planet(vec3 d, vec3 a, vec3 b, float t) {
    vec3 rgb = vec3(.006, .008, .02) + stars(d, t, 1.3) + b * pow(fbm(d * 2.0 + 3.0, 5), 3.2) * .8;
    vec3 aim = normalize(vec3(.35, .40, 1.0)), side = normalize(cross(vec3(0, 1, 0), aim)), top = cross(aim, side), sun = normalize(vec3(-.75, .5, .42));
    if (dot(d, aim) <= 0.0) return rgb;
    vec2 p = vec2(dot(d, side), dot(d, top)) / dot(d, aim) / .36;
    float r = length(p);
    vec2 g = turn(-.36) * p, ring = vec2(g.x, g.y / .22);
    float reach = length(ring), bands = .5 + .5 * noise(vec3(reach * 26.0, 1, 1)) * noise(vec3(reach * 9.0, 4, 1)) * 2.0;
    float disc = smoothstep(1.28, 1.33, reach) * smoothstep(2.25, 2.1, reach) * (1.0 - .85 * smoothstep(.03, .0, abs(reach - 1.78))) * bands;
    vec3 n = vec3(p, sqrt(max(0.0, 1.0 - r * r)));
    float shade = clamp(dot(n, sun), 0.0, 1.0), globe = smoothstep(1.0, .992, r);
    vec3 m = n; m.xy = turn(-.36) * m.xy; m.xz = turn(t * .02) * m.xz;
    float flow = m.y * 6.5 + (fbm(m * vec3(2.2, 7.0, 2.2) + vec3(0, 0, t * .01), 6) - .5) * 2.4, stripes = .5 + .5 * sin(flow * 2.2);
    vec3 land = mix(mix(b * .75, a, stripes), pale(a, .55), pow(.5 + .5 * sin(flow * 5.3 + 1.0), 4.0) * .5);
    float gloom = 1.0 - .55 * smoothstep(.05, .0, abs(g.y - .16 * (g.x * .3 + .9)) - .03) * step(r, 1.0);
    vec3 ringTint = mix(pale(a, .55), b, .5 + .5 * sin(reach * 19.0)) * (.35 + .65 * smoothstep(-.4, .5, -(g.x * sun.x) + .3));
    float behind = step(0.0, g.y);
    rgb = mix(rgb, ringTint, disc * behind * .85);
    rgb = mix(rgb, land * (shade * 1.25 + .015) * gloom, globe);
    rgb += a * pow(1.0 - n.z, 3.0) * shade * 1.4 * globe + mix(a, b, .4) * exp(-max(r - 1.0, 0.0) * 13.0) * .55 * (1.0 - globe) * smoothstep(-.7, .7, dot(normalize(p + 1e-4), sun.xy));
    rgb = mix(rgb, ringTint, disc * (1.0 - behind) * .9);
    vec2 moon = (p - vec2(-1.75, 1.15)) / .13;
    float mr = length(moon), md = smoothstep(1.0, .95, mr);
    vec3 mn = vec3(moon, sqrt(max(0.0, 1.0 - mr * mr)));
    return mix(rgb, vec3(.75) * (.6 + .5 * fbm(mn * 3.0, 5)) * clamp(dot(mn, sun), 0.0, 1.0) * 1.3, md);
}

vec3 warp(vec3 d, vec3 a, vec3 b, float t) {
    float height = acos(clamp(d.y, -1.0, 1.0)), depth = 1.0 / tan(max(height * .5, .015)), angle = atan(d.x, d.z);
    vec3 rgb = b * .05 + mix(a, b, .5) * exp(-height * 2.6) * .8;
    for (int i = 0; i < 4; i++) {
        float f = float(i), lanes = 70.0 + f * 46.0, lane = floor(angle / TAU * lanes), across = abs(fract(angle / TAU * lanes) - .5) * 2.0;
        lane = mod(lane, lanes);
        float seed = hash(vec3(lane, f, 2)), far = fract(log(depth) * .32 + t * (.16 + .32 * seed) + seed * 7.0);
        float streak = smoothstep(1.0 - .5 * hash(vec3(lane, f, 5)), 1.0, far) * smoothstep(1.0, .97, far) + smoothstep(.0, .3, far) * smoothstep(.65, .3, far) * .28;
        rgb += mix(pale(a, .6), mix(a, b, seed), smoothstep(0.0, 1.2, height)) * streak * smoothstep(1.0, .1, across) * step(.42, seed) * smoothstep(.02, .35, height) * 1.2;
    }
    vec2 ring = vec2(cos(angle), sin(angle));
    float mist = fbm(vec3(ring * 2.0, log(depth) * 1.6 + t * .5), 5);
    return rgb + b * pow(mist, 3.0) * 1.4 + pale(a, .75) * exp(-height * 8.0) * 1.3;
}

vec3 bloodMoon(vec3 d, vec3 a, vec3 b, float t) {
    float h = max(d.y, 0.0);
    vec3 rgb = mix(b * .34, vec3(.012, .004, .014), smoothstep(0.0, .65, h)) + stars(d, t, .9) * .5;
    vec3 aim = normalize(vec3(.2, .38, 1.0)), side = normalize(cross(vec3(0, 1, 0), aim)), top = cross(aim, side);
    vec2 p = vec2(dot(d, side), dot(d, top)) / max(dot(d, aim), .01) / .27;
    float r = dot(d, aim) > 0.0 ? length(p) : 9.0, disc = smoothstep(1.0, .985, r);
    vec3 n = vec3(p, sqrt(max(0.0, 1.0 - min(r * r, 1.0))));
    float seas = fbm(n * 2.1 + 4.0, 6), rough = fbm(n * 9.0, 5), pits = 0.0;
    for (int i = 0; i < 9; i++) {
        vec2 c = vec2(hash(vec3(float(i), 1, 3)), hash(vec3(float(i), 2, 3))) * 1.5 - .75;
        float size = .05 + .13 * hash(vec3(float(i), 3, 3)), e = length(p - c) / size;
        pits += (smoothstep(1.25, 1.0, e) * smoothstep(.75, 1.0, e) * .8 - smoothstep(1.0, .5, e) * .35);
    }
    vec3 rock = mix(b * .45, a, smoothstep(.30, .62, seas)) * (.55 + .7 * rough + .28 * pits) * (.45 + .75 * n.z);
    rgb = mix(rgb, rock * 1.15, disc) + a * exp(-max(r - 1.0, 0.0) * 1.5) * .42 * (1.0 - disc) + pale(a, .3) * exp(-max(r - 1.0, 0.0) * 9.0) * .4 * (1.0 - disc);
    vec2 q = d.xz / (h + .15);
    float cloud = smoothstep(.44, .78, fbm(vec3(q * .8 + t * .02, t * .012), 6)), near = exp(-r * .55);
    return mix(rgb, mix(vec3(.018, .006, .014), a * .75, near * (1.0 - cloud * .7)), cloud * .88) + b * exp(-h * 9.0) * .25;
}

vec3 abyssal(vec3 d, vec3 a, vec3 b, float t) {
    float h = clamp(d.y, -1.0, 1.0);
    vec3 rgb = mix(b * .10, mix(b, a, .35) * .55, smoothstep(-.3, 1.0, h));
    if (h > .02) {
        vec2 p = d.xz / (h + .06) * 1.5;
        vec2 q = p;
        float light = 0.0;
        for (int i = 1; i < 6; i++) {
            float f = float(i);
            q = p + vec2(cos(t * .55 - q.x + f) + sin(t * .45 + q.y * 1.1), sin(t * .5 - q.y + f * 1.3) + cos(t * .4 + q.x));
            light += 1.0 / length(vec2(p.x / (sin(q.x + t * .3) / .016), p.y / (cos(q.y + t * .3) / .016)) + 1e-4) * .0016;
        }
        vec2 u = p * 1.3 + .5 * sin(p.yx * 1.7 + t * .5);
        float net = pow(1.0 - abs(noise(vec3(u, t * .25)) * 2.0 - 1.0), 6.0) + .6 * pow(1.0 - abs(noise(vec3(u * 1.9 + 5.0, t * .3)) * 2.0 - 1.0), 7.0);
        rgb += pale(a, .45) * net * smoothstep(.04, .8, h) * .75 + pale(a, .6) * exp(-length(d.xz) * 2.4) * .55;
    }
    float angle = atan(d.x, d.z);
    vec2 ring = vec2(cos(angle), sin(angle));
    float shafts = smoothstep(.42, .85, fbm(vec3(ring * 4.0, t * .06), 5) + .22 * noise(vec3(ring * 15.0, t * .1)));
    rgb += mix(a, b, .3) * shafts * smoothstep(-.2, .9, h) * .55;
    vec3 grit = vec3(angle * 9.0, h * 14.0 + t * .12, 1.0), cell = floor(grit);
    vec2 at = fract(grit.xy) - .5 - .6 * (vec2(hash(cell), hash(cell + 3.0)) - .5);
    return rgb + pale(a, .6) * smoothstep(.09, .0, length(at)) * step(.72, hash(cell + 8.0)) * (.35 + .35 * sin(t + hash(cell) * 30.0));
}

vec3 sky(int id, vec3 d, vec3 a, vec3 b, float t) {
    switch (id) {
        case 0: return aurora(d, a, b, t);
        case 1: return nebula(d, a, b, t);
        case 2: return horizonOfEvents(d, a, b, t);
        case 3: return strands(d, a, b, t);
        case 4: return synth(d, a, b, t);
        case 5: return galaxy(d, a, b, t);
        case 6: return tempest(d, a, b, t);
        case 7: return dusk(d, a, b, t);
        case 8: return planet(d, a, b, t);
        case 9: return warp(d, a, b, t);
        case 10: return bloodMoon(d, a, b, t);
        default: return abyssal(d, a, b, t);
    }
}`;
const ART_GLSL = String.raw`const float PI = 3.14159265, TAU = 6.2831853;

float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 71.7)); }
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
    float sum = 0.0, weight = .5;
    for (int i = 0; i < 5; i++) {
        sum += weight * noise(p);
        p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
        weight *= .5;
    }
    return sum;
}
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
/** A soft line whose core is one pixel or 'width' wide, whichever is larger. */
float line(float d, float width) {
    float px = fwidth(d) + 1e-5;
    return smoothstep(width + px, max(0.0, width - px), abs(d));
}
float glow(float d, float reach) { d = abs(d) / reach; return exp(-d * 2.6); }
float arcs(float angle, float count, float fill) { return smoothstep(fill, fill - .06, abs(fract(angle / TAU * count) - .5) * 2.0); }
vec3 film(float x) { return .5 + .5 * cos(TAU * (x + vec3(0, .33, .67))); }
vec3 pale(vec3 c, float k) { return mix(c, vec3(1), k); }
/** Tiny stars on a grid, with their own flicker. */
float stars(vec2 p, float t, float rare) {
    vec2 cell = floor(p), f = fract(p) - .5, o = (hash2(cell) - .5) * .7;
    float on = step(rare, hash(cell + 9.1)), d = length(f - o);
    return on * (smoothstep(.12, 0.0, d) + .35 * exp(-d * 14.0)) * (.6 + .4 * sin(t * 3.0 + hash(cell) * 40.0));
}

/** One made-up glyph: strokes picked from a 3 by 3 lattice by the cell's number. */
float glyph(vec2 p, float id) {
    float d = 9.0;
    for (int i = 0; i < 4; i++) {
        vec2 a = floor(hash2(vec2(id, float(i))) * 2.99) - 1.0, b = floor(hash2(vec2(id + 3.7, float(i) + 5.0)) * 2.99) - 1.0;
        if (a == b) b = -a + vec2(0, 1);
        vec2 w = b - a, q = p - a * .5;
        d = min(d, length(q - w * .5 * clamp(dot(q, w * .5) / dot(w * .5, w * .5), 0.0, 1.0)));
    }
    return d;
}

float polygon(vec2 p, float sides) {
    float a = atan(p.x, p.y), w = TAU / sides;
    return cos(floor(.5 + a / w) * w - a) * length(p);
}

// Results are premultiplied: rgb is light, a is how much of the background it hides.

/** A summoning circle that draws itself as progress goes from 0 to 1. */
vec4 arcane(vec2 p, vec3 a, vec3 b, float k, float t) {
    float r = length(p), angle = atan(p.y, p.x), ink = 0.0, heat = 0.0;
    float open = clamp(k * 1.25, 0.0, 1.0), sweep = smoothstep(0.0, .04, open * 1.05 - fract((angle + PI) / TAU + .25));
    for (int i = 0; i < 2; i++) {
        float radius = i == 0 ? .93 : .74, w = i == 0 ? .011 : .007;
        ink += line(r - radius, w) * sweep;
        heat += glow(r - radius, .06) * .5 * sweep;
    }
    ink += line(r - .97, .004) * arcs(angle - t * .5, 36.0, .55) * sweep;
    // A band of writing between the two rings.
    float turned = angle + t * .22, count = 26.0, cell = floor(turned / TAU * count);
    vec2 q = vec2((fract(turned / TAU * count) - .5) * TAU * .835 / count, r - .835) * 13.0;
    q.x = -q.x;
    float shown = step(hash(vec2(cell, 4.0)), open * 1.2 - .1);
    float g = glyph(q, mod(cell, count) + 11.0);
    ink += smoothstep(.12, .03, g) * shown * step(abs(r - .835), .085);
    heat += exp(-g * 3.5) * .35 * shown * smoothstep(.1, .06, abs(r - .835));
    // Two counter-rotating squares and an inner hexagram.
    float bloom = smoothstep(.15, .8, open);
    for (int i = 0; i < 2; i++) {
        float d = polygon(turn(-t * .3 + float(i) * PI / 4.0) * p, 4.0) - .515 * bloom;
        ink += line(d, .006) * bloom;
        heat += glow(d, .035) * .3 * bloom;
    }
    float star = min(abs(polygon(turn(t * .42) * p, 3.0) - .2 * bloom), abs(polygon(turn(t * .42 + PI) * p, 3.0) - .2 * bloom));
    float inside = step(r, .42 * bloom);
    ink += line(star, .006) * inside + line(r - .42 * bloom, .008) + line(r - .13 * bloom, .008);
    heat += (glow(star, .03) * inside + glow(r - .42 * bloom, .05)) * .4;
    for (int i = 0; i < 4; i++) {
        vec2 c = p - .73 * bloom * vec2(cos(-t * .3 + float(i) * PI / 2.0), sin(-t * .3 + float(i) * PI / 2.0));
        float d = length(c);
        ink += line(d - .085, .006) + smoothstep(.035, .02, d);
        heat += glow(d - .085, .04) * .6;
    }
    float sheen = .75 + .35 * sin(angle * 2.0 - t * 1.6);
    float veil = smoothstep(1.0, .2, r) * .10 * open + glow(r, .5) * .16;
    vec3 body = mix(b, a, smoothstep(.2, .9, r));
    ink = min(ink, 1.0) * sheen;
    return vec4(pale(body, .55) * ink + body * (heat + veil), ink * .55);
}

/** Ice that grows outward in six branching arms. */
vec4 frost(vec2 p, vec3 a, vec3 b, float k, float t) {
    float r = length(p), grown = sqrt(clamp(k * 1.5, 0.0, 1.0));
    float sector = PI / 3.0, angle = atan(p.y, p.x), local = abs(mod(angle + sector / 2.0, sector) - sector / 2.0);
    vec2 q = vec2(cos(local), sin(local)) * r;
    float d = abs(q.y) - .012 * (1.2 - r);
    for (int i = 1; i <= 6; i++) {
        float at = float(i) * .145, len = .30 * (1.0 - at * .75) * (.75 + .4 * hash(vec2(float(i), 2.0)));
        vec2 s = q - vec2(at, 0), w = vec2(.5, .866) * len;
        d = min(d, length(s - w * clamp(dot(s, w) / dot(w, w), 0.0, 1.0)) - .008);
        for (int j = 1; j <= 2; j++) {
            vec2 twig = s - w * float(j) * .33, u = vec2(1, 0) * len * .3;
            d = min(d, length(twig - u * clamp(dot(twig, u) / dot(u, u), 0.0, 1.0)) - .005);
        }
    }
    float front = smoothstep(grown, grown - .08, r), rim = exp(-abs(r - grown) * 26.0) * step(.01, 1.0 - k);
    float ice = smoothstep(.006, -.004, d) * front, halo = exp(-max(d, 0.0) * 34.0) * front;
    float sparkle = stars(p * 15.0, t * 2.0, .78) * front;
    float sheet = front * smoothstep(1.0, .3, r) * (.10 + .10 * fbm(p * 5.0));
    vec3 rgb = pale(a, .75) * ice + mix(a, b, r) * (halo * .55 + sheet) + pale(a, .6) * rim * .8 + vec3(1) * sparkle * .9;
    return vec4(rgb, ice * .5 + sheet * .6);
}

/** Rings of liquid chrome spreading from the middle. */
vec4 liquid(vec2 p, vec3 a, vec3 b, float k, float t) {
    float r = length(p), front = k * 1.15;
    float wobble = .035 * sin(atan(p.y, p.x) * 5.0 + t * 2.0) + .05 * (fbm(p * 3.0 + t * .3) - .5);
    float x = (r + wobble - front) * 21.0;
    float envelope = exp(-pow((r - front * .72) * 3.6, 2.0)) * smoothstep(front + .05, front - .02, r) * smoothstep(1.0, .8, r);
    float slope = cos(x) * envelope;
    vec3 n = normalize(vec3(p / max(r, .01) * slope * 1.3, .55));
    float shine = pow(max(dot(n, normalize(vec3(-.5, .6, .65))), 0.0), 26.0), back = pow(max(dot(n, normalize(vec3(.7, -.4, .45))), 0.0), 12.0);
    vec3 body = mix(b * .35, a, .5 + .5 * slope) * (.35 + .4 * abs(slope));
    vec3 rgb = body * envelope + pale(a, .85) * shine * envelope * 1.5 + b * back * envelope + film(n.x * .7 + r) * .18 * envelope;
    return vec4(rgb, envelope * .6);
}

/** A lotus whose three layers of petals open one after another. */
vec4 lotus(vec2 p, vec3 a, vec3 b, float k, float t) {
    vec4 sum = vec4(0);
    for (int layer = 0; layer < 3; layer++) {
        float f = float(layer), open = smoothstep(f * .16, .45 + f * .18, k), count = 10.0 - f * 2.0, size = (.97 - f * .25) * open;
        vec2 q = turn(f * .33 + t * (.14 - f * .1)) * p;
        float angle = atan(q.y, q.x), w = TAU / count, local = mod(angle + w / 2.0, w) - w / 2.0, r = length(q) / max(size, .01);
        float half_ = w * .56 * pow(max(sin(PI * clamp(r, 0.0, 1.0)), 0.0), .62) * (1.12 - .45 * r);
        float d = abs(local) - half_, body = smoothstep(.02, -.02, d) * step(r, 1.0);
        float vein = exp(-abs(local) * 34.0) + .35 * exp(-abs(abs(local) - half_ * .5) * 40.0);
        float edge = exp(-abs(d) * 22.0) * smoothstep(1.02, .98, r) * step(.03, r);
        vec3 tint = mix(b, a, smoothstep(.1, 1.0, r));
        vec3 rgb = tint * (.22 + .5 * r * r) * body + pale(tint, .55) * (edge * .75 + vein * body * .3);
        sum = sum * (1.0 - body * .55) + vec4(rgb, body * .42) * open;
    }
    float r = length(p);
    sum.rgb += pale(b, .7) * exp(-r * 9.0) * k + b * exp(-r * 3.0) * .25 * k;
    return sum * smoothstep(1.0, .97, r);
}

/** A tunnel of twisting light around a black core. */
vec4 vortex(vec2 p, vec3 a, vec3 b, float k, float t) {
    float r = length(p), angle = atan(p.y, p.x), open = smoothstep(0.0, .35, k);
    float s = r / max(open, .01), depth = 1.0 / (s + .12);
    float arms = fbm(vec2(angle * 3.0 / PI * 1.5 + depth * .9 - t * .8, depth * 1.7 - t * 1.4));
    float arms2 = fbm(vec2(angle * 2.0 + depth * 1.4 - t * .8, depth * 2.6 - t * 1.9) + 9.0);
    // Both noises are cut where the angle wraps; blending with a mirrored copy hides the seam.
    float mirror = fbm(vec2((angle > 0.0 ? angle - TAU : angle + TAU) * 3.0 / PI * 1.5 + depth * .9 - t * .8, depth * 1.7 - t * 1.4));
    arms = mix(arms, mirror, smoothstep(PI - .5, PI, abs(angle)) * .5);
    float swirl = pow(clamp(arms * 1.5 - .12, 0.0, 1.0), 2.4), wall = smoothstep(.16, .5, s) * smoothstep(1.0, .62, s);
    float rim = exp(-abs(s - .84) * 15.0), hot = exp(-abs(s - .26) * 17.0);
    vec3 rgb = mix(a, b, clamp(s * 1.3 - .1 + arms2 * .5 - .25, 0.0, 1.0)) * wall * swirl * 2.1 + pale(a, .5) * hot * .9 + a * rim * (.35 + arms) + pale(b, .7) * pow(swirl, 3.0) * wall;
    float hole = smoothstep(.98, .72, s);
    return vec4(rgb, hole * mix(.96, .55, smoothstep(.2, .8, s))) * open;
}

/** A ring of restless arcs. */
vec4 storm(vec2 p, vec3 a, vec3 b, float k, float t) {
    float r = length(p), angle = atan(p.y, p.x), radius = .2 + .68 * sqrt(k), light = 0.0, core = 0.0;
    vec2 way = p / max(r, .01);
    for (int i = 0; i < 4; i++) {
        float f = float(i), beat = floor(t * 14.0 + f * .37);
        float bend = (fbm(way * (2.4 + f) + beat * 3.17 + f * 11.0) - .48) * (.32 + .1 * f);
        float d = abs(r - radius * (1.0 - f * .13) - bend), on = .45 + .55 * hash(vec2(beat, f));
        core += smoothstep(.02, .004, d) * on;
        light += .011 / (d + .012) * on;
    }
    for (int i = 0; i < 5; i++) {
        float f = float(i), beat = floor(t * 9.0 + f * .61), dir = hash(vec2(beat, f + 20.0)) * TAU;
        vec2 q = turn(-dir) * p;
        float d = abs(q.y - (fbm(vec2(q.x * 7.0, beat * 5.0 + f)) - .48) * .3 * smoothstep(0.0, .3, q.x)), part = step(0.0, q.x) * smoothstep(radius * 1.15, radius * .6, q.x);
        core += smoothstep(.014, .003, d) * part;
        light += .007 / (d + .012) * part;
    }
    float fade = smoothstep(1.0, .8, r);
    light = min(light, 2.2);
    return vec4(mix(b, a, clamp(light, 0.0, 1.0)) * light * .75 + vec3(1) * min(core, 1.0) * .9 + a * exp(-r * 2.6) * .22, min(core, 1.0) * .4) * fade;
}

float tongues(vec2 q, float t) {
    q.y -= t * 1.25;
    float warp = fbm(q * 1.3 + vec2(0, t * .3));
    return fbm(q * vec2(1.5, 1.0) + warp * 1.4);
}
vec3 burn(float heat, vec3 a, vec3 b) {
    vec3 c = mix(b * .75, a, smoothstep(.3, .75, heat));
    return mix(c, pale(a, .8), smoothstep(.8, 1.3, heat)) * smoothstep(0.0, .55, heat);
}

/** Fire seen from above, blown outward. */
vec4 ember(vec2 p, vec3 a, vec3 b, float k, float t) {
    float r = length(p), radius = .15 + .7 * sqrt(k);
    vec2 way = p / max(r, .01);
    float flow = fbm(way * 2.6 + vec2(r * 3.0 - t * 1.6, t * .4)) + .5 * fbm(way * 6.0 + vec2(-t * 1.1, r * 5.0 - t * 2.2));
    float body = 1.0 - abs(r - radius * .86) / (.13 + .25 * flow), heat = pow(clamp(body, 0.0, 1.0), .8) * (flow * 1.75 - .28);
    heat *= smoothstep(1.0, .82, r);
    float sparks = stars(turn(t * .1) * p * 11.0 - way * t * 2.0, t * 3.0, .86) * smoothstep(1.0, .5, r) * step(.2, r);
    vec3 rgb = burn(heat, a, b) + pale(a, .4) * sparks * 1.2 + b * exp(-abs(r - radius) * 4.0) * .22 * smoothstep(1.0, .8, r);
    return vec4(rgb, smoothstep(.2, .8, heat) * .45);
}

/** A spiral galaxy lying on the plane. */
vec4 galaxy(vec2 p, vec3 a, vec3 b, float k, float t) {
    p /= max(smoothstep(0.0, .5, k), .02);
    float r = length(p), angle = atan(p.y, p.x), spin = angle * 2.0 + log(r + .06) * 5.2 - t * .7;
    float arm = pow(.5 + .5 * cos(spin), 2.2), dust = fbm(turn(-t * .16 + 2.2 * log(r + .1)) * p * 6.0);
    float disc = smoothstep(1.0, .15, r), body = disc * (arm * (.25 + dust * 1.35) + .10);
    float lane = smoothstep(.5, .74, fbm(turn(-t * .16 + 2.2 * log(r + .1)) * p * 4.0 + 5.0)) * arm;
    float core = exp(-r * 13.0) * 1.2 + exp(-r * 4.6) * .3, dots = stars(turn(-t * .22) * p * 17.0, t, .62) * disc * (.35 + arm) + stars(turn(-t * .3) * p * 31.0, t, .7) * disc * arm * .6;
    vec3 rgb = mix(pale(a, .35), b, smoothstep(.05, .85, r)) * body * (1.0 - .6 * lane) + pale(a, .8) * core + pale(mix(a, b, dust), .7) * dots;
    return vec4(rgb, clamp(body * .55, 0.0, .6)) * smoothstep(1.0, .8, r);
}

vec3 facing(vec2 p) { return vec3(p, sqrt(max(0.0, 1.0 - dot(p, p)))); }

/** A soap bubble; progress pops it into beads. */
vec4 bubble(vec2 p, vec3 a, vec3 b, float k, float t) {
    float size = .62 + .33 * (1.0 - pow(1.0 - min(k * 2.2, 1.0), 3.0)), pop = smoothstep(.62, 1.0, k);
    vec2 q = p / size;
    float r = length(q);
    q *= 1.0 + .03 * sin(atan(q.y, q.x) * 3.0 + t * 7.0) * (1.0 - k);
    float inside = smoothstep(1.0, .985, length(q)), edge = pow(clamp(r, 0.0, 1.0), 5.0);
    vec3 n = facing(q);
    float flow = fbm(q * 2.0 + vec2(t * .25, -t * .35)), thick = flow * 1.7 + q.y * .7 + n.z * .8 + t * .12;
    vec3 sheen = mix(film(thick), mix(a, b, .5 + .5 * sin(thick * 5.0)), .55);
    float tear = smoothstep(pop * 1.25 - .12, pop * 1.25, noise(q * 4.0 + 3.0) * .8 + (1.0 - r) * .3 + .05);
    float shine = pow(max(dot(n, normalize(vec3(-.45, .6, .66))), 0.0), 60.0) + .5 * pow(max(dot(n, normalize(vec3(.5, -.55, .67))), 0.0), 34.0);
    vec3 rgb = sheen * (edge * 1.1 + .10 + .16 * flow) + vec3(1) * shine * .95 + pale(a, .4) * exp(-abs(r - .985) * 60.0);
    vec4 skin = vec4(rgb, edge * .25 + .03) * inside * tear;
    float bead = 0.0;
    for (int i = 0; i < 14; i++) {
        float f = float(i), dir = f * 2.4 + hash(vec2(f, 1.0));
        vec2 at = vec2(cos(dir), sin(dir)) * size * (.9 + .22 * pop * hash(vec2(f, 3.0))) - vec2(0, .1 * pop * pop);
        float d = length(p - at), s = .035 * (1.0 - pop) * (.5 + hash(vec2(f, 7.0)));
        bead += smoothstep(s, s * .5, d) + .3 * exp(-d * 40.0) * (1.0 - pop);
    }
    return skin + vec4(pale(mix(a, b, .5), .45) * bead * step(.01, pop), 0);
}

/** A sphere of hexagon plates. Progress sends a wave across it from the front. */
vec4 shield(vec2 p, vec3 a, vec3 b, float k, float t) {
    float r = length(p);
    if (r > 1.0) return vec4(0);
    vec3 n = facing(p);
    float fres = pow(1.0 - n.z, 2.4);
    vec4 sum = vec4(0);
    for (int side = 0; side < 2; side++) {
        vec3 m = side == 0 ? n : vec3(n.xy, -n.z);
        m.xz = turn(t * .22) * m.xz;
        // Equal steps along the surface keep the plates about the same size.
        vec2 q = vec2(atan(m.x, m.z) * 3.82, asin(clamp(m.y, -1.0, 1.0)) * 3.6);
        q.x *= mix(1.0, cos(asin(clamp(m.y, -1.0, 1.0))), .0);
        vec2 s = vec2(1, 1.7320508), h1 = mod(q, s) - s * .5, h2 = mod(q - s * .5, s) - s * .5, h = dot(h1, h1) < dot(h2, h2) ? h1 : h2;
        vec2 id = floor((q - h) * 2.0 + .5);
        h = abs(h);
        float edge = .5 - max(dot(h, s * .5), h.x), polar = smoothstep(.99, .8, abs(m.y));
        float wire = smoothstep(.055, .015, edge) * polar, halo = exp(-edge * 11.0) * polar;
        float wave = side == 0 ? r - k * 1.5 : 2.0 - r - k * 1.5, hit = exp(-wave * wave * 26.0) * (1.0 - k);
        float plate = pow(hash(id + floor(t * .8 + hash(id) * 5.0)), 7.0) * smoothstep(.0, .2, edge);
        float depth = side == 0 ? 1.0 : .38;
        sum.rgb += depth * (mix(a, b, .5 + .5 * m.y) * (wire * (.38 + fres) + halo * .16 + plate * .28 + hit * (.35 + plate * 2.0)) + pale(a, .75) * wire * hit * 1.6);
        sum.a += depth * wire * .22;
    }
    sum.rgb += mix(b, a, fres) * fres * .95 + pale(a, .7) * exp(-(1.0 - r) * 46.0) * .8 + b * .035;
    return sum * smoothstep(1.0, .985, r);
}

/** A boiling ball of plasma with filaments. */
vec4 plasma(vec2 p, vec3 a, vec3 b, float k, float t) {
    float r = length(p) / .62;
    vec4 sum = vec4(b * exp(-max(r - 1.0, 0.0) * 4.2) * .5 * smoothstep(1.6, 1.0, r), 0);
    if (r < 1.0) {
        vec3 n = facing(p / .62);
        vec2 q = n.xy / (.55 + n.z) * 1.4;
        float f = fbm(q * 2.0 + vec2(t * .3, t * .2) + fbm(q * 3.0 - t * .4) * 1.6), veins = pow(1.0 - abs(f * 2.0 - 1.0), 7.0);
        sum = vec4(mix(b * .35, a, f) * (.35 + .6 * f) + pale(a, .75) * veins * 1.2 + a * pow(1.0 - n.z, 3.0) * .9, .85) * smoothstep(1.0, .97, r);
    }
    return sum;
}

/** A black hole with a bent accretion disc, seen a little from above. */
vec4 abyss(vec2 p, vec3 a, vec3 b, float k, float t) {
    float open = k >= .999 ? 1.0 : smoothstep(0.0, .2, k) * smoothstep(1.0, .8, k);
    vec2 q = p / max(open, .02);
    if (dot(q, q) > 1.0) return vec4(0);
    // Light is followed step by step past the hole, so the disc behind it shows above and below.
    vec3 at = vec3(q * 7.6, 12.0), way = vec3(0, 0, -1), light = vec3(0);
    at.yz = turn(.17) * at.yz; way.yz = turn(.17) * way.yz;
    at.xy = turn(.22) * at.xy; way.xy = turn(.22) * way.xy;
    float pass = 1.0, h2 = dot(cross(at, way), cross(at, way));
    bool eaten = false;
    for (int i = 0; i < 90; i++) {
        float r2 = dot(at, at), stride = clamp(sqrt(r2) * .13, .05, .9);
        way -= stride * 1.5 * h2 * at / (r2 * r2 * sqrt(r2));
        vec3 next = at + way * stride;
        if (at.y * next.y < 0.0) {
            vec3 hit = mix(at, next, at.y / (at.y - next.y));
            float d = length(hit.xz);
            if (d > 2.5 && d < 7.0) {
                float gas = fbm(turn(9.0 / (d + .5) - t * 5.0 / pow(d, 1.1)) * hit.xz * vec2(1.1)), rings = .6 + .4 * sin(d * 9.0 + gas * 6.0);
                float power = smoothstep(2.5, 3.0, d) * smoothstep(7.0, 3.6, d) * (.25 + gas * 1.5) * rings * (1.0 - .55 * hit.x / d);
                light += pass * mix(pale(a, .75), mix(a, b, smoothstep(3.4, 5.6, d)), smoothstep(2.6, 3.9, d)) * power * 1.7;
                pass *= 1.0 - min(power * .8, .9);
            }
        }
        at = next;
        if (dot(at, at) < 1.0) { eaten = true; break; }
        if (at.z < -12.0) break;
    }
    float fade = smoothstep(1.0, .8, length(q));
    return vec4(light + b * exp(-length(q) * 4.0) * .3 * (eaten ? 0.0 : 1.0), eaten ? 1.0 : 1.0 - pass) * fade * open;
}

// Cloth and ribbons: x runs along the length in blocks or 0..1, y goes from -1 to 1 across.

vec4 silk(vec2 p, vec3 a, vec3 b, float k, float t) {
    float fold = sin(p.x * 3.1 - t * 1.6 + sin(p.y * 2.3 + t * .8) * 1.1) * .6 + sin(p.x * 7.3 + p.y * 3.1 - t * 2.3) * .3, slope = cos(p.x * 3.1 - t * 1.6 + sin(p.y * 2.3 + t * .8) * 1.1);
    float edge = smoothstep(1.0, .93, abs(p.y)), hem = exp(-(1.0 - abs(p.y)) * 16.0);
    float shine = pow(clamp(.5 + .5 * slope, 0.0, 1.0), 9.0), weave = .94 + .06 * sin(p.y * 90.0) * sin(p.x * 90.0);
    vec3 body = mix(b, a, .5 + .5 * fold) * (.36 + .3 * slope) * weave;
    return vec4(body + pale(a, .6) * shine * .55 + pale(a, .5) * hem * .7, .62) * edge;
}

vec4 blaze(vec2 p, vec3 a, vec3 b, float k, float t) {
    float body = tongues(vec2(p.y * 1.7 + 4.0, -p.x * 1.6), t) * 1.9 - .52 - pow(abs(p.y), 2.0) * .5;
    float heat = clamp(body * 1.25 - .02, 0.0, 1.3) * smoothstep(1.0, .75, abs(p.y));
    float sparks = stars(vec2(p.y * 5.0, p.x * 5.0 + t * 2.4), t * 4.0, .88);
    return vec4(burn(heat, a, b) + pale(a, .5) * sparks * smoothstep(1.0, .6, abs(p.y)), smoothstep(.15, .6, heat) * .6);
}

/** Deep space printed on the surface. */
vec4 cosmos(vec2 p, vec3 a, vec3 b, float k, float t) {
    vec2 q = p * vec2(1.0, .8);
    float n = fbm(q * 1.7 + vec2(t * .08, -t * .05)), m = fbm(q * 2.6 + n * 1.9 - t * .07);
    vec3 rgb = vec3(.012, .01, .03) + b * pow(n, 2.0) * 1.15 + a * pow(m, 3.6) * 2.6;
    rgb += vec3(1) * (stars(q * 8.0, t, .72) * .9 + stars(q * 15.0 + 4.0, t * 1.3, .74) * .55 + stars(q * 27.0 + 9.0, t, .78) * .4);
    float edge = smoothstep(1.0, .95, abs(p.y)), hem = exp(-(1.0 - abs(p.y)) * 18.0);
    return vec4(rgb + pale(a, .45) * hem * .85, .93) * edge;
}

vec4 curtain(vec2 p, vec3 a, vec3 b, float k, float t) {
    float x = p.x * 1.6, sway = fbm(vec2(x * .9 - t * .25, 1.0)) * 1.6 - .8;
    float rays = .35 + .65 * fbm(vec2(x * 6.0 + p.y * .5, t * .5)), fine = .7 + .3 * noise(vec2(x * 30.0, t * 1.4));
    float y = p.y * .5 + .5, low = smoothstep(-.02, .14 + .12 * sway, y), high = pow(clamp(1.0 - y, 0.0, 1.0), 1.25);
    float light = low * high * rays * fine * 2.3;
    vec3 rgb = mix(a, b, smoothstep(.12, .85, y + sway * .15)) * light + pale(a, .55) * exp(-abs(y - .12 - .1 * sway) * 22.0) * rays * .8;
    return vec4(rgb, light * .16);
}

vec4 volts(vec2 p, vec3 a, vec3 b, float k, float t) {
    float light = 0.0, core = 0.0;
    for (int i = 0; i < 3; i++) {
        float f = float(i), beat = floor(t * 16.0 + f * .4);
        float path = (fbm(vec2(p.x * 2.2 + f * 7.0, beat * 1.9)) - .48) * 1.7 + (noise(vec2(p.x * 13.0, beat + f)) - .5) * .28;
        float d = abs(p.y - path), on = .4 + .6 * hash(vec2(beat, f));
        core += smoothstep(.07, .015, d) * on;
        light += .05 / (d + .05) * on;
    }
    float fade = smoothstep(1.0, .6, abs(p.y));
    return vec4(mix(b, a, clamp(light * .6, 0.0, 1.0)) * light * .62 + vec3(1) * min(core, 1.0), min(core, 1.0) * .45) * fade;
}

vec4 chrome(vec2 p, vec3 a, vec3 b, float k, float t) {
    vec2 q = vec2(p.x * 1.5 - t * .45, p.y * 1.2);
    for (int i = 1; i < 5; i++) q += vec2(.55, .4) / float(i) * sin(q.yx * float(i) * 1.35 + t * vec2(.5, .35) + float(i) * 1.7);
    vec3 n = normalize(vec3(cos(q.x + sin(q.y)), sin(q.y * 1.3 + q.x), 1.1));
    float sky = smoothstep(-.6, .7, n.y), band = pow(.5 + .5 * sin(n.y * 6.0 + n.x * 5.0), 8.0);
    vec3 rgb = mix(b * .12, a * .75, sky * sky) + pale(a, .75) * band * .55 + vec3(1) * pow(max(dot(n, normalize(vec3(-.4, .5, .75))), 0.0), 36.0);
    float edge = smoothstep(1.0, .94, abs(p.y));
    return vec4(rgb + a * exp(-(1.0 - abs(p.y)) * 14.0) * .4, .94) * edge;
}

vec4 holo(vec2 p, vec3 a, vec3 b, float k, float t) {
    vec2 q = vec2(p.x * 2.0, p.y);
    float facet = 0.0, best = 9.0, id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 cell = floor(q * 1.7) + vec2(x, y), at = cell + hash2(cell);
        float d = dot(q * 1.7 - at, q * 1.7 - at);
        if (d < best) { facet = sqrt(best) - sqrt(d); best = d; id = hash(cell); }
        else facet = min(facet, sqrt(d) - sqrt(best));
    }
    vec3 foil = mix(film(id * .8 + p.x * .28 + p.y * .22 - t * .13), mix(a, b, id), .42);
    float flash = pow(.5 + .5 * sin(id * 40.0 + t * 1.5 + p.x * 2.0), 12.0), edge = smoothstep(1.0, .95, abs(p.y));
    return vec4(foil * (.45 + .3 * id) + vec3(1) * (flash * .6 + smoothstep(.06, .0, facet) * .55), .72) * edge;
}

/** Flames rising around a body; the middle stays clear. */
vec4 pyre(vec2 p, vec3 a, vec3 b, float k, float t) {
    float y = p.y * .5 + .5, wide = .62 * (1.0 - .62 * y * y) + .05, body = abs(p.x) / wide;
    float n = tongues(vec2(p.x * 2.4, p.y * 1.7), t * 1.25);
    float shell = smoothstep(1.25, .72, body + (n - .5) * 1.1), hollow = mix(.30, 1.0, smoothstep(.15, .85, body));
    float heat = shell * (n * 1.75 - .18 - y * .55) * hollow * smoothstep(0.0, .1, y) * smoothstep(1.0, .78, y);
    float sparks = stars(vec2(p.x * 7.0 + sin(p.y * 5.0 + t) * .3, p.y * 7.0 - t * 3.2), t * 4.0, .9) * smoothstep(1.0, .55, abs(p.x)) * smoothstep(1.0, .6, y);
    heat = max(heat, 0.0) * 1.25;
    return vec4(burn(heat, a, b) * .9 + pale(a, .55) * sparks, smoothstep(.35, 1.1, heat) * .35);
}

vec4 wingPane(vec2 p, float centre, float narrow, float size, vec3 a, vec3 b, float t) {
    float angle = atan(p.y, p.x) - centre, r = length(p), open = cos(clamp(angle * narrow, -PI / 2.0, PI / 2.0));
    float reach = size * pow(max(open, 0.0), .42) * (1.0 + .10 * sin(angle * 2.2) + .025 * cos(angle * 13.0)), s = r / max(reach, .001);
    float d = reach - r, body = smoothstep(-.005, .02, d);
    float far = smoothstep(.03, .10, fwidth(r));  // Small wings lose their fine lines instead of sparkling.
    float fan = angle * 7.0 + .25, vein = smoothstep(.075, .02, abs(fract(fan + .5) - .5) * (r + .1)) * smoothstep(.14, .3, s);
    float cell = smoothstep(.03, .008, abs(s - .38 - .06 * cos(fan * 2.0))), border = smoothstep(.20, .13, d + .03 * cos(fan * TAU));
    float spots = smoothstep(.27, .15, length(vec2(fract(fan) - .5, (d - .065) * 9.0)));
    float dust = fbm(p * 7.0 + centre), shimmer = .75 + .35 * sin(r * 8.0 - t * 2.2 + dust * 4.0);
    vec3 pane = mix(pale(a, .4), mix(a, b, smoothstep(.25, 1.0, s)), smoothstep(.05, .5, s)) * (.55 + .5 * dust) * shimmer;
    float ink = max(max(vein, cell) * .85 * (1.0 - far), border * (1.0 - .45 * far));
    vec3 rgb = pane * (1.0 - ink) + b * .10 * ink + pale(a, .75) * mix(spots, .22, far) * border + pale(a, .4) * exp(-abs(d) * 60.0) * .9;
    return vec4(rgb, mix(.62, .92, ink)) * body + vec4(a * exp(-max(-d, 0.0) * 22.0) * .3 * (1.0 - body) * smoothstep(0.0, .3, open), 0);
}

/** The right half of a butterfly: x from 0 at the body to 1, y from -1 to 1. */
vec4 monarch(vec2 p, vec3 a, vec3 b, float k, float t) {
    if (p.x < .004) return vec4(0);
    vec4 low = wingPane(p, -.80, 1.95, .80, a, b, t), high = wingPane(p, .60, 1.85, .98, a, b, t);
    return high + low * (1.0 - high.a);
}

/** A blade of light along x from 0 to 1. */
vec4 blade(vec2 p, vec3 a, vec3 b, float k, float t) {
    float x = p.x, y = abs(p.y), hilt = .22, tip = sqrt(clamp((1.0 - x) / .22, 0.0, 1.0));
    float wide = x > hilt ? .13 * tip * (1.15 - .4 * x) : .07, body = smoothstep(wide + .02, wide - .02, y) * step(.02, x) * step(x, .995);
    float guard = smoothstep(.030 - .022 * y, .012, abs(x - hilt + .10 * y * y)) * smoothstep(.46, .42, y), ridge = exp(-y * 26.0) * step(hilt, x), gem = smoothstep(.10, .06, length((p - vec2(hilt, 0)) * vec2(2.4, 1)));
    float runes = smoothstep(.13, .04, glyph(vec2(fract(x * 11.0) - .5, p.y * 4.5) * vec2(1.9, 1.0), floor(x * 11.0) + 30.0)) * step(hilt + .06, x) * step(x, .8);
    float haze = exp(-max(y - wide, 0.0) * 7.0) * smoothstep(0.0, .15, x) * smoothstep(1.06, .9, x) * (.55 + .3 * fbm(vec2(x * 7.0 - t * 3.0, p.y * 3.0)));
    vec3 rgb = mix(a, pale(a, .7), smoothstep(wide, 0.0, y)) * body * (x > hilt ? .85 : .35) + vec3(1) * (ridge * .55 + runes * .7) + pale(b, .35) * guard + pale(b, .75) * gem + mix(b, a, x) * haze * .75;
    return vec4(rgb, max(body * .75, guard * .9)) * smoothstep(1.0, .8, y);
}

/** Light standing on the ground; x wraps around once from 0 to 1, y goes from -1 to 1 upward. */
vec4 beam(vec2 p, vec3 a, vec3 b, float k, float t) {
    float y = p.y * .5 + .5, x = p.x * TAU;
    vec2 ring = vec2(cos(x), sin(x));
    float rays = fbm(ring * 2.7 + vec2(t * .3, -t * .2)), fine = noise(ring * 17.0 + t * .6), climb = fbm(ring * 2.0 + vec2(0, y * 4.0 - t * 1.8));
    float light = pow(1.0 - y, 1.5) * (.22 + rays * 1.0) * (.7 + .5 * fine) + pow(climb, 3.0) * (1.0 - y) * 1.1, foot = exp(-y * 16.0);
    return vec4(mix(a, b, smoothstep(.0, .8, y)) * light + pale(a, .7) * foot * .8, light * .10);
}

/** A sakura petal on its own quad. */
vec4 petal(vec2 p, vec3 a, vec3 b, float k, float t) {
    float y = p.y * .5 + .5, wide = .74 * pow(max(sin(PI * pow(clamp(y, 0.0, 1.0), .72)), 0.0), .8), notch = .16 * exp(-abs(p.x) * 7.0);
    float body = smoothstep(wide + .03, wide - .03, abs(p.x)) * smoothstep(1.0 - notch, .96 - notch, y) * step(.01, y);
    float vein = exp(-abs(p.x) * 16.0) * (1.0 - y) + .3 * exp(-abs(abs(p.x) - y * .3) * 22.0) * (1.0 - y);
    vec3 rgb = mix(b, pale(a, .3), smoothstep(0.0, .75, y)) * (.78 + .22 * sin(p.x * 3.0 + 1.0)) + pale(a, .6) * vein * .35;
    return vec4(rgb, .92) * body;
}

/** The bell of a jellyfish, with folds of light under it. */
vec4 medusa(vec2 p, vec3 a, vec3 b, float k, float t) {
    float beat = sin(t * 2.6), wide = .78 + .08 * beat;
    vec2 q = vec2(p.x / wide, (p.y - .28) / (.62 - .06 * beat));
    vec4 sum = vec4(0);
    for (int i = 0; i < 7; i++) {
        float f = float(i) - 3.0, y = clamp((.25 - p.y) / 1.2, 0.0, 1.0);
        float x = f * .17 * wide + (.10 + .05 * abs(f)) * sin(y * 6.0 - t * 2.6 + f * 1.3) * y, d = abs(p.x - x);
        float on = step(p.y, .27) * smoothstep(1.0, .55, y + .06 * abs(f));
        sum.rgb += mix(a, b, y) * (exp(-d * 34.0) * .85 + exp(-d * 9.0) * .16) * on;
    }
    float r = length(q), skirt = q.y + .16 + .09 * cos(q.x * 15.0);
    float bell = smoothstep(1.0, .96, r) * smoothstep(-.03, .03, skirt), rim = pow(clamp(r, 0.0, 1.0), 4.0);
    float ribs = pow(.5 + .5 * cos(q.x * 15.0 / (.35 + .65 * sqrt(max(0.0, 1.0 - q.y * q.y)))), 5.0);
    vec3 skin = mix(b, a, clamp(q.y + .3, 0.0, 1.0)) * (.28 + rim * .8 + ribs * .2) + pale(a, .7) * (exp(-length(q - vec2(0, .22)) * 5.0) * .7 + exp(-abs(skirt) * 22.0) * .6 + pow(max(0.0, 1.0 - length(q - vec2(-.35, .5)) * 3.0), 2.0) * .7);
    sum = sum * (1.0 - bell * .6) + vec4(skin, .45) * bell;
    sum.rgb += a * exp(-length(p - vec2(0, .25)) * 3.4) * .20;
    return sum * smoothstep(1.0, .85, max(abs(p.x), abs(p.y)));
}

/** Molten cracks running outward through charred ground. */
vec4 crack(vec2 p, vec3 a, vec3 b, float k, float t) {
    float r = length(p), angle = atan(p.y, p.x), best = 9.0, next = 9.0;
    vec2 q = p * (4.6 - 1.4 * r) + (vec2(noise(p * 5.0), noise(p * 5.0 + 8.0)) - .5) * .7;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 cell = floor(q) + vec2(x, y);
        float d = length(q - cell - .15 - .7 * hash2(cell));
        if (d < best) { next = best; best = d; } else next = min(next, d);
    }
    vec2 way = p / max(r, .01);
    float reach = (.62 + .55 * noise(way * 3.5 + 4.0)) * min(k * 1.6, 1.0), on = smoothstep(reach, reach - .16, r) * smoothstep(1.0, .9, r);
    float d = next - best, wide = .15 * (1.0 - r * .75), seam = smoothstep(wide, wide * .35, d) * on, halo = exp(-d * 8.0) * on;
    float heat = (.55 + .6 * fbm(p * 5.0 - way * t * .5)) * (1.0 - k * .45), char_ = smoothstep(.9, .1, r / max(reach, .01)) * .55;
    vec3 rgb = mix(b, a, heat) * seam * (.6 + heat) + pale(a, .75) * smoothstep(wide * .5, 0.0, d) * on * heat + a * halo * heat * .55 + pale(a, .3) * exp(-r * 7.0) * (1.0 - k) * 1.4;
    return vec4(rgb, max(char_ * on, seam * .5));
}

// Weather. These are often a few pixels wide, so fine lines fade out before they sparkle.

vec4 flake(vec2 p, vec3 a, vec3 b, float k, float t) {
    float r = length(p), w = PI / 3.0, local = abs(mod(atan(p.y, p.x) + w * .5, w) - w * .5), near = smoothstep(.16, .05, fwidth(p.x) + fwidth(p.y));
    vec2 q = vec2(cos(local), sin(local)) * r;
    float d = q.y;
    for (int i = 1; i < 4; i++) {
        vec2 s = q - vec2(float(i) * .2, 0), u = vec2(.5, .866) * (.30 - .06 * float(i));
        d = min(d, length(s - u * clamp(dot(s, u) / dot(u, u), 0.0, 1.0)));
    }
    float ice = smoothstep(.05, .015, d) * smoothstep(.86, .8, r) * near, soft = exp(-r * r * 9.0) * mix(1.0, .35, near) * smoothstep(1.0, .7, r);
    return vec4(pale(a, .7) * ice + mix(b, pale(a, .5), soft) * soft, ice * .6 + soft * .45);
}

/** A falling streak; x runs from the tail to the head. */
vec4 drop(vec2 p, vec3 a, vec3 b, float k, float t) {
    float y = abs(p.y), tail = p.x * p.x * smoothstep(1.0, .97, p.x), core = smoothstep(.5, .0, y) * tail, head = exp(-length(vec2((p.x - .95) * 9.0, p.y * 1.4)) * 2.6) * smoothstep(1.0, .97, p.x);
    return vec4(mix(b, a, p.x) * exp(-y * 3.0) * tail * .8 * smoothstep(1.0, .8, y) + pale(a, .8) * (core * .5 + head), core * .25);
}

vec4 cinder(vec2 p, vec3 a, vec3 b, float k, float t) {
    float r = length(p), beat = .6 + .4 * noise(vec2(t * 7.0, 3.0)), core = smoothstep(.26, .10, r + .12 * noise(p * 5.0 + t));
    return vec4(mix(a, pale(a, .7), core) * core * beat * 1.6 + mix(b, a, .5) * exp(-r * 3.6) * smoothstep(1.0, .6, r) * beat * 1.1, core * .4);
}

/** A mote of light with a thin ring and a cross glint. */
vec4 mote(vec2 p, vec3 a, vec3 b, float k, float t) {
    float r = length(p), pulse = .75 + .25 * sin(t * 2.2), near = smoothstep(.2, .06, fwidth(r)), cross_ = exp(-abs(p.x) * 26.0 - abs(p.y) * 4.0) + exp(-abs(p.y) * 26.0 - abs(p.x) * 4.0);
    float ring = smoothstep(.05, .0, abs(r - .5 * pulse)) * near;
    return vec4((pale(a, .7) * exp(-r * r * 90.0) * 1.2 + a * exp(-r * 6.0) * .75 + a * exp(-r * 3.0) * .22 + a * cross_ * .4 + b * ring * .35) * pulse * smoothstep(1.0, .75, r), 0);
}

vec4 art(int id, vec2 p, vec3 a, vec3 b, float k, float t) {
    switch (id) {
        case 0: return arcane(p, a, b, k, t);
        case 1: return frost(p, a, b, k, t);
        case 2: return liquid(p, a, b, k, t);
        case 3: return lotus(p, a, b, k, t);
        case 4: return vortex(p, a, b, k, t);
        case 5: return storm(p, a, b, k, t);
        case 6: return ember(p, a, b, k, t);
        case 7: return galaxy(p, a, b, k, t);
        case 8: return bubble(p, a, b, k, t);
        case 9: return shield(p, a, b, k, t);
        case 10: return plasma(p, a, b, k, t);
        case 11: return abyss(p, a, b, k, t);
        case 12: return silk(p, a, b, k, t);
        case 13: return blaze(p, a, b, k, t);
        case 14: return cosmos(p, a, b, k, t);
        case 15: return curtain(p, a, b, k, t);
        case 16: return volts(p, a, b, k, t);
        case 17: return chrome(p, a, b, k, t);
        case 18: return holo(p, a, b, k, t);
        case 19: return pyre(p, a, b, k, t);
        case 20: return monarch(p, a, b, k, t);
        case 21: return blade(p, a, b, k, t);
        case 22: return beam(p, a, b, k, t);
        case 23: return petal(p, a, b, k, t);
        case 24: return medusa(p, a, b, k, t);
        case 25: return crack(p, a, b, k, t);
        case 26: return flake(p, a, b, k, t);
        case 27: return drop(p, a, b, k, t);
        case 28: return cinder(p, a, b, k, t);
        case 29: return mote(p, a, b, k, t);
    }
    return vec4(0);
}`;
