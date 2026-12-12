/* ==========================================================================
   Sky — a WebGL "sunset" that *is* the progress indicator.
   As time runs out the sun sinks and the light warms from cool morning
   blue to golden hour to ember red. Rendered at reduced resolution and
   ~30 fps: it is a soft, slow field, so this costs almost nothing.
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
uniform float uSun;
uniform float uSunX;
uniform float uHY;
uniform float uInt;
uniform float uFlash;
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
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = vec2((uv.x - 0.5) * asp, uv.y);
  float t = uTime;
  float HY = uHY;                             // horizon
  float R = 0.075 + 0.02 * smoothstep(HY + 0.4, HY - 0.05, uSun); // sun grows as it sets

  // domain-warped haze
  vec2 q = vec2(fbm(p * 1.3 + vec2(0.0, t * 0.020)), fbm(p * 1.3 + vec2(5.2, -t * 0.017)));
  vec2 r = vec2(fbm(p * 1.9 + q * 1.6 + vec2(t * 0.013, 1.7)), fbm(p * 1.9 + q * 1.6 + vec2(8.3, -t * 0.011)));
  float n = fbm(p * 1.1 + r * 1.3);

  // ---------- sky
  float hs = clamp((uv.y - HY) / (1.0 - HY), 0.0, 1.0);
  vec3 sky = mix(uHor, uSky, smoothstep(0.0, 1.0, pow(hs, 0.75) + (n - 0.5) * 0.16));

  vec2 sp = vec2(uSunX, uSun);
  float d = length(p - sp);
  float low  = 1.0 - smoothstep(HY, HY + 0.55, uSun);      // 0 high in the sky → 1 near horizon
  float disc = smoothstep(R, R - 0.006 - 0.035 * (1.0 - low), d);
  float rim  = exp(-max(d - R, 0.0) * 9.0);
  float halo = exp(-d * 1.9);
  vec3 discCol = mix(uGlow, vec3(1.0, 0.97, 0.92), 0.25 - 0.2 * low);
  sky += discCol * disc * (0.5 + 0.12 * low) * uInt;
  sky += uGlow * (rim * 0.16 + halo * 0.26) * uInt;

  // long thin clouds drifting across, catching the light
  float s = fbm(vec2(p.x * 0.85 + t * 0.008, p.y * 7.0) + r * 0.9);
  float cloud = smoothstep(0.56, 0.9, s) * (1.0 - hs * 0.6);
  sky = mix(sky, uHor * 0.9 + uGlow * 0.18 * uInt, cloud * 0.55 * (0.4 + 0.6 * low));
  sky *= 0.93 + 0.14 * n;

  // ---------- sea
  float depth = clamp((HY - uv.y) / HY, 0.0, 1.0);
  vec3 sea = mix(uHor * 0.62 + uGlow * 0.035, uSky * 0.55, pow(depth, 0.7));
  float rx = abs(p.x - uSunX);
  float w = 0.05 + 0.03 * low + depth * (0.16 + 0.12 * low);
  float wave = noise(vec2(p.x * 7.0 + t * 0.07, (HY - uv.y) * 140.0 / (0.25 + depth) - t * 0.9));
  wave = max(wave, noise(vec2(p.x * 13.0 - t * 0.05, (HY - uv.y) * 220.0 / (0.25 + depth) - t * 1.3)) * 0.9);
  float glint = smoothstep(0.52, 0.95, wave);
  float sunUp = smoothstep(HY - R, HY + 0.05, uSun);
  float refl = exp(-rx * rx / (w * w)) * glint * sunUp * (0.3 + 0.7 * low);
  sea += uGlow * refl * 0.5 * uInt;
  sea += uGlow * exp(-rx * 2.5) * (1.0 - depth) * 0.06 * uInt;

  // ---------- horizon seam
  float seam = smoothstep(HY - 0.0015, HY + 0.0015, uv.y);
  vec3 col = mix(sea, sky, seam);
  float line = exp(-abs(uv.y - HY) * 260.0);
  float haze = exp(-abs(uv.y - HY) * 10.0);
  col += uGlow * (line * (0.10 + 0.25 * low) + haze * (0.03 + 0.10 * low)) * uInt * (0.6 + 0.6 * exp(-abs(p.x - uSunX) * 1.4));

  // alarm flash
  col = mix(col, uGlow * 0.95, clamp(uFlash, 0.0, 1.0) * 0.5 * (0.55 + 0.45 * n));

  // vignette
  vec2 vv = (uv - 0.5) * vec2(0.95, 1.15);
  col *= 1.0 - dot(vv, vv) * 0.95;

  // dither to kill banding
  col += (hash(gl_FragCoord.xy + fract(t * 3.7) * 91.0) - 0.5) * 0.028;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

// Day → golden hour → sunset → dusk
const STOPS = [
  { p: 0.00, alt: 1.00, sky: '#04070f', hor: '#14223d', glow: '#ffe0bd', i: 0.85 },
  { p: 0.40, alt: 0.70, sky: '#07070f', hor: '#2a1f3c', glow: '#ffc890', i: 0.95 },
  { p: 0.72, alt: 0.40, sky: '#0a0611', hor: '#43192a', glow: '#ff9f55', i: 1.00 },
  { p: 0.92, alt: 0.14, sky: '#0b0509', hor: '#4d141c', glow: '#ff6334', i: 1.05 },
  { p: 1.00, alt: -0.05, sky: '#080306', hor: '#360b10', glow: '#ff4326', i: 1.10 },
].map((s) => ({ ...s, sky: hex(s.sky), hor: hex(s.hor), glow: hex(s.glow) }));

const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function paletteAt(progress) {
  const p = Math.max(0, Math.min(1, progress));
  let i = 0;
  while (i < STOPS.length - 2 && p > STOPS[i + 1].p) i++;
  const a = STOPS[i], b = STOPS[i + 1];
  const t = (p - a.p) / (b.p - a.p);
  const e = t * t * (3 - 2 * t);
  return {
    alt: lerp(a.alt, b.alt, e),
    sky: lerp3(a.sky, b.sky, e),
    hor: lerp3(a.hor, b.hor, e),
    glow: lerp3(a.glow, b.glow, e),
    intensity: lerp(a.i, b.i, e),
  };
}

export function glowCss(progress) {
  const g = paletteAt(progress).glow.map((v) => Math.round(v * 255));
  return `rgb(${g[0]} ${g[1]} ${g[2]})`;
}

export function createSky(canvas, { reducedMotion = false } = {}) {
  const gl = canvas.getContext('webgl', {
    antialias: false, alpha: false, depth: false, stencil: false,
    powerPreference: 'low-power', preserveDrawingBuffer: false,
  });

  const target = { ...paletteAt(0), flash: 0, x: 0, hy: 0.2 };
  const cur = { ...paletteAt(0), flash: 0, x: 0, hy: 0.2 };
  target.intensity = cur.intensity = 0.75;
  let flashPulse = 0;

  if (!gl) {
    document.documentElement.classList.add('no-webgl');
    return { set() {}, flash() {}, setPulse() {} };
  }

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
    console.warn('[sky] falling back to CSS:', err);
    document.documentElement.classList.add('no-webgl');
    return { set() {}, flash() {}, setPulse() {} };
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = {};
  for (const n of ['uRes', 'uTime', 'uSun', 'uSunX', 'uHY', 'uInt', 'uFlash', 'uSky', 'uHor', 'uGlow']) {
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
  resize();
  window.addEventListener('resize', resize, { passive: true });

  const seed = Math.random() * 100;
  let last = performance.now();
  let acc = 0;
  let clock = seed;
  const speed = reducedMotion ? 0.25 : 1;

  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    clock += dt * speed;

    // ease toward the targets
    const k = 1 - Math.exp(-dt * 1.6);
    cur.alt = lerp(cur.alt, target.alt, k);
    cur.x = lerp(cur.x, target.x, k);
    cur.hy = lerp(cur.hy, target.hy, k);
    cur.intensity = lerp(cur.intensity, target.intensity, k);
    cur.sky = lerp3(cur.sky, target.sky, k);
    cur.hor = lerp3(cur.hor, target.hor, k);
    cur.glow = lerp3(cur.glow, target.glow, k);

    let f = target.flash;
    if (flashPulse) {
      const ph = (now / 1000) % 1;
      f = Math.max(f, Math.pow(1 - ph, 3) * flashPulse);
    }
    cur.flash = lerp(cur.flash, f, 1 - Math.exp(-dt * 14));

    if (acc >= 1 / 32 || flashPulse) {
      acc = 0;
      gl.uniform2f(U.uRes, canvas.width, canvas.height);
      gl.uniform1f(U.uTime, clock);
      gl.uniform1f(U.uHY, cur.hy);
      gl.uniform1f(U.uSun, cur.hy + cur.alt * (0.86 - cur.hy));
      gl.uniform1f(U.uSunX, cur.x);
      gl.uniform1f(U.uInt, cur.intensity);
      gl.uniform1f(U.uFlash, cur.flash);
      gl.uniform3fv(U.uSky, cur.sky);
      gl.uniform3fv(U.uHor, cur.hor);
      gl.uniform3fv(U.uGlow, cur.glow);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  return {
    /** Ease toward the palette for this progress (0 → 1). */
    set(progress, { intensity, alt, x, horizon } = {}) {
      Object.assign(target, paletteAt(progress));
      if (intensity != null) target.intensity = intensity;
      if (alt != null) target.alt = alt;
      if (x != null) target.x = x;
      if (horizon != null) target.hy = horizon;
    },
    /** Jump straight to the current targets (no easing). */
    snap() { Object.assign(cur, target); },
    /** Short single flash. */
    flash(amount = 1) { cur.flash = Math.max(cur.flash, amount); },
    /** Repeating once-per-second flash while ringing (0 = off). */
    setPulse(amount) { flashPulse = reducedMotion ? Math.min(amount, 0.3) : amount; },
  };
}
