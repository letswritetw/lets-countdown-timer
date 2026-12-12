/* ==========================================================================
   Dawn — the timer backdrop. As the countdown runs, night gives way to
   morning. The moon and the sun share one half-circle arc over the sea:
   the moon sets from the top centre down to the right, while the sun rises
   from the left horizon up to the top centre. Time up = the sun is overhead.
   Rendered with WebGL at reduced resolution and ~30 fps; it only runs
   while the timer screen is open.
   ========================================================================== */

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2  uRes;
uniform float uTime;
uniform float uHY;      // horizon height (0..1 from bottom)
uniform vec2  uSun;     // sun centre
uniform float uMoon;    // moon visibility 0..1
uniform float uStars;   // star visibility 0..1
uniform vec2  uMoonPos;
uniform vec3  uSky;
uniform vec3  uHor;
uniform vec3  uGlow;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = vec2((uv.x - 0.5) * asp, uv.y);
  float t = uTime;
  float HY = uHY;

  vec2 q = vec2(fbm(p * 1.3 + vec2(0.0, t * 0.02)), fbm(p * 1.3 + vec2(5.2, -t * 0.017)));
  float n = fbm(p * 1.4 + q * 1.4 + vec2(t * 0.01, 0.0));

  // ---------- sky
  float hs = clamp((uv.y - HY) / (1.0 - HY), 0.0, 1.0);
  vec3 sky = mix(uHor, uSky, smoothstep(0.0, 1.0, pow(hs, 0.7) + (n - 0.5) * 0.12));

  // stars
  vec2 sg = gl_FragCoord.xy / 3.0;
  float st = step(0.9965, hash(floor(sg)));
  float tw = 0.55 + 0.45 * sin(t * 1.7 + hash(floor(sg) + 7.0) * 40.0);
  sky += vec3(0.85, 0.9, 1.0) * st * tw * uStars * smoothstep(0.15, 0.6, hs) * 0.7;

  // sun and moon share one radius
  float R = 0.09 * clamp(asp * 1.6, 0.6, 1.0);

  // moon (crescent with a soft halo)
  float md = length(p - uMoonPos);
  float mr = R;
  float disc = smoothstep(mr, mr - 0.005, md);
  float cut = smoothstep(mr * 0.92, mr * 0.92 - 0.005, length(p - uMoonPos - vec2(0.47, 0.33) * mr));
  float crescent = disc * (1.0 - cut);
  vec3 moonCol = vec3(0.88, 0.91, 1.0);
  sky += moonCol * crescent * 0.85 * uMoon;
  sky += vec3(0.45, 0.55, 0.85) * exp(-md * 0.5 / mr) * 0.12 * uMoon;

  // sun
  vec2 sp = uSun;
  float d = length(p - sp);
  float sdisc = smoothstep(R, R - 0.005, d);
  float halo = exp(-d * 2.4);
  float rise = smoothstep(HY - R, HY + 0.25, uSun.y);     // 0 hidden → 1 up
  vec3 sunCol = mix(uGlow, vec3(1.0, 0.97, 0.9), 0.35);
  sky += sunCol * sdisc * 0.62;
  sky += uGlow * halo * (0.15 + 0.3 * rise);

  // thin clouds catching the first light
  float s = fbm(vec2(p.x * 0.8 + t * 0.008, p.y * 6.5) + q);
  float cloud = smoothstep(0.55, 0.88, s) * (1.0 - hs * 0.5);
  sky = mix(sky, uHor * 0.85 + uGlow * 0.2 * rise, cloud * 0.4);

  // ---------- sea
  float depth = clamp((HY - uv.y) / HY, 0.0, 1.0);
  vec3 sea = mix(uHor * 0.55 + uGlow * 0.03, uSky * 0.5, pow(depth, 0.7));
  float wave = noise(vec2(p.x * 7.0 + t * 0.07, (HY - uv.y) * 140.0 / (0.25 + depth) - t * 0.9));
  wave = max(wave, noise(vec2(p.x * 13.0 - t * 0.05, (HY - uv.y) * 220.0 / (0.25 + depth) - t * 1.3)) * 0.9);
  float glint = smoothstep(0.52, 0.95, wave);
  float w = 0.06 + depth * 0.22;
  float rsx = p.x - uSun.x;
  float rs = exp(-rsx * rsx / (w * w)) * glint * rise;
  float rmx = p.x - uMoonPos.x;
  float rm = exp(-rmx * rmx / (w * w * 0.4)) * glint * uMoon * 0.35;
  sea += uGlow * rs * 0.5 + moonCol * rm * 0.35;

  // ---------- horizon
  float seam = smoothstep(HY - 0.0015, HY + 0.0015, uv.y);
  vec3 col = mix(sea, sky, seam);
  float line = exp(-abs(uv.y - HY) * 260.0);
  float haze = exp(-abs(uv.y - HY) * 9.0);
  col += uGlow * (line * (0.06 + 0.25 * rise) + haze * (0.04 + 0.12 * rise)) * (0.6 + 0.6 * exp(-abs(p.x - uSun.x) * 1.4));

  // vignette + dither
  vec2 vv = (uv - 0.5) * vec2(0.95, 1.15);
  col *= 1.0 - dot(vv, vv) * 0.9;
  col += (hash(gl_FragCoord.xy + fract(t * 3.7) * 91.0) - 0.5) * 0.024;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

// Colours: night → blue hour → dawn → morning
const STOPS = [
  { p: 0.00, sky: '#03050c', hor: '#0a1222', glow: '#ff8a5c' },
  { p: 0.40, sky: '#060a1a', hor: '#1f2244', glow: '#ff8f62' },
  { p: 0.72, sky: '#0d1430', hor: '#5a3550', glow: '#ffa66e' },
  { p: 0.90, sky: '#141d40', hor: '#8a4a52', glow: '#ffbf7a' },
  { p: 1.00, sky: '#18234a', hor: '#a1584f', glow: '#ffd08a' },
].map((s) => ({ ...s, sky: hex(s.sky), hor: hex(s.hor), glow: hex(s.glow) }));

// Sun position along its quarter arc, linear in time: 0 = on the left
// horizon, 1 = top centre. It starts just below the horizon so it is
// hidden, and reaches the top exactly when time is up.
export const SUN_START = -0.18;
export const SUN_END = 1;

const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function paletteAt(progress) {
  const p = Math.max(0, Math.min(1, progress));
  let i = 0;
  while (i < STOPS.length - 2 && p > STOPS[i + 1].p) i++;
  const a = STOPS[i], b = STOPS[i + 1];
  const t = (p - a.p) / (b.p - a.p);
  return {
    p,
    alt: lerp(SUN_START, SUN_END, p),
    moon: 1 - p,                              // fades steadily…
    stars: Math.max(0, 1 - p / 0.65),
    sky: lerp3(a.sky, b.sky, t),
    hor: lerp3(a.hor, b.hor, t),
    glow: lerp3(a.glow, b.glow, t),
  };
}

const noop = { start() {}, stop() {}, set() {}, snap() {} };

export function createDawn(canvas, { reducedMotion = false } = {}) {
  const gl = canvas.getContext('webgl', {
    antialias: false, alpha: false, depth: false, stencil: false,
    powerPreference: 'low-power', preserveDrawingBuffer: false,
  });
  if (!gl) return noop;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.warn('[dawn] WebGL unavailable, using the plain backdrop:', err);
    return noop;
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = {};
  for (const n of ['uRes', 'uTime', 'uHY', 'uSun', 'uMoon', 'uStars', 'uMoonPos', 'uSky', 'uHor', 'uGlow']) {
    U[n] = gl.getUniformLocation(prog, n);
  }

  const resize = () => {
    const scale = Math.min(1, (window.devicePixelRatio || 1) * 0.5);
    const w = Math.max(2, Math.round(window.innerWidth * scale));
    const h = Math.max(2, Math.round(window.innerHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  };
  window.addEventListener('resize', resize, { passive: true });

  const target = { ...paletteAt(0), hy: 0.24, arc: 1 };
  const cur = { ...paletteAt(0), hy: 0.24, arc: 1 };
  let running = false;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let clock = Math.random() * 100;
  const speed = reducedMotion ? 0.25 : 1;

  const draw = () => {
    const W = canvas.width, H = canvas.height;
    const asp = W / H;
    // One half-circle (an ellipse fitted to the screen) centred on the
    // horizon. Sun: left horizon (angle π) → top (π/2). Moon: top (π/2) →
    // just under the right horizon, so both move a little every second.
    const hy = cur.hy;
    const rx = Math.min(0.62, 0.5 * asp - 0.07);
    const sa = Math.PI - (Math.PI / 2) * Math.min(1, cur.alt);
    const ma = Math.PI / 2 - (Math.PI / 2 + 0.12) * cur.p;
    const ry = 0.885 - hy;
    const sx = rx * cur.arc * Math.cos(sa), sy = hy + ry * Math.sin(sa);
    const mx = rx * Math.cos(ma), my = hy + ry * Math.sin(ma);
    gl.uniform2f(U.uRes, W, H);
    gl.uniform1f(U.uTime, clock);
    gl.uniform1f(U.uHY, cur.hy);
    gl.uniform2f(U.uSun, sx, sy);
    gl.uniform1f(U.uMoon, cur.moon);
    gl.uniform1f(U.uStars, cur.stars);
    gl.uniform2f(U.uMoonPos, mx, my);
    gl.uniform3fv(U.uSky, cur.sky);
    gl.uniform3fv(U.uHor, cur.hor);
    gl.uniform3fv(U.uGlow, cur.glow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const frame = (now) => {
    if (!running) return;
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    acc += dt;
    clock += dt * speed;
    const k = 1 - Math.exp(-dt * 1.6);
    for (const key of ['p', 'alt', 'moon', 'stars', 'hy', 'arc']) cur[key] = lerp(cur[key], target[key], k);
    cur.sky = lerp3(cur.sky, target.sky, k);
    cur.hor = lerp3(cur.hor, target.hor, k);
    cur.glow = lerp3(cur.glow, target.glow, k);
    if (acc >= 1 / 32) {
      acc = 0;
      draw();
    }
    raf = requestAnimationFrame(frame);
  };

  return {
    start() {
      if (running) return;
      running = true;
      resize();
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    /** Ease toward the scene for this progress (0 → 1). `arc` scales the
        sun's sideways travel (0 = straight up the middle). */
    set(progress, { horizon, alt, arc = 1 } = {}) {
      Object.assign(target, paletteAt(progress));
      target.arc = arc;
      if (horizon != null) target.hy = horizon;
      if (alt != null) target.alt = alt;
    },
    /** Jump straight to the targets and paint once. */
    snap() {
      Object.assign(cur, target);
      resize();
      draw();
    },
  };
}
