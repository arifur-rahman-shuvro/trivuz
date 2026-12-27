// A small WebGL2 renderer for the network. Written by hand so the loader costs a few
// kilobytes and needs no library: a loader must not be the thing everyone waits for.
import { buildNetwork, nextTier, phase, random, startTier, QUALITY, type Tier } from "@/lib/network";

const HEAD = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform vec4 uCam;
vec3 project(vec3 p) {
  float cy = cos(uCam.x), sy = sin(uCam.x), cp = cos(uCam.y), sp = sin(uCam.y);
  vec3 q = vec3(p.x * cy + p.z * sy, p.y, p.z * cy - p.x * sy);
  q = vec3(q.x, q.y * cp - q.z * sp, q.y * sp + q.z * cp);
  float f = 4.2 / (4.2 - q.z);
  return vec3(q.xy * f * uCam.z + uRes * vec2(.5, uCam.w), q.z);
}
vec4 clip(vec2 s) { return vec4(s / uRes * 2. - 1., 0., 1.); }
float depth(float z) { return clamp(.8 + z * .5, .36, 1.15); }
`;
const LINE_VS = HEAD + `
in vec3 a, b; in vec4 s; in float wave;
out float vAcross, vAlong, vAlpha, vPulse, vWave, vLen;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1) * 2. - 1.);
  vec3 p = project(a), q = project(mix(a, b, clamp(s.w, 0., 1.)));
  vec2 d = q.xy - p.xy; float len = max(length(d), .001); vec2 n = vec2(-d.y, d.x) / len;
  float half_ = s.x * 2.2;
  gl_Position = clip(mix(p.xy, q.xy, c.x) + n * c.y * half_);
  vAcross = c.y * 2.2; vAlong = c.x * s.w; vPulse = s.z; vWave = wave; vLen = len;
  vAlpha = s.y * depth(mix(p.z, q.z, c.x));
}`;
const LINE_FS = `#version 300 es
precision highp float;
in float vAcross, vAlong, vAlpha, vPulse, vWave, vLen;
uniform float uFront;
out vec4 o;
void main() {
  float x = abs(vAcross);
  float core = exp(-x * x * 3.2), halo = exp(-x * x * .65) * .16;
  float head = vPulse < 0. ? 0. : exp(-pow((vAlong - vPulse) * vLen / 14., 2.));
  float front = exp(-pow((vWave - uFront) * 1.5, 2.));
  vec3 base = mix(vec3(.086, .545, .808), vec3(.259, .784, 1.), clamp(vAlpha * 1.6, 0., 1.));
  vec3 ice = vec3(.66, .91, 1.);
  vec3 c = base * (core + halo) * vAlpha * (1. + front * 1.6) + ice * head * (core + halo) * .95 + ice * front * core * vAlpha * .5;
  // Premultiplied: the alpha follows the light, so empty parts of a quad stay see-through.
  o = vec4(c, max(c.r, max(c.g, c.b)));
}`;
const DOT_VS = HEAD + `
in vec3 a; in vec3 s;
out vec2 vUv; out float vAlpha, vSoft;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.;
  vec3 p = project(a);
  float r = s.x * (.8 + .2 * depth(p.z));
  gl_Position = clip(p.xy + c * r * 4.);
  vUv = c * 4.; vSoft = s.z; vAlpha = s.y * depth(p.z);
}`;
const DOT_FS = `#version 300 es
precision highp float;
in vec2 vUv; in float vAlpha, vSoft;
out vec4 o;
void main() {
  float d = length(vUv);
  float core = smoothstep(1.15, .7, d), halo = exp(-d * d * .42) * .5 * smoothstep(4., 2., d);
  vec3 c = vec3(.78, .95, 1.) * core * (1. - vSoft) + vec3(.2, .72, 1.) * halo * (1. + vSoft);
  c *= vAlpha;
  o = vec4(c, max(c.r, max(c.g, c.b)));
}`;

function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link");
  return p;
}
/** One instanced draw: a float buffer laid out as the named attributes. */
function batch(gl: WebGL2RenderingContext, p: WebGLProgram, layout: [string, number][], count: number) {
  const stride = layout.reduce((n, [, size]) => n + size, 0), data = new Float32Array(count * stride);
  const vao = gl.createVertexArray()!, buffer = gl.createBuffer()!;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  let offset = 0;
  for (const [name, size] of layout) {
    const at = gl.getAttribLocation(p, name);
    if (at >= 0) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4); gl.vertexAttribDivisor(at, 1); }
    offset += size;
  }
  const u = { res: gl.getUniformLocation(p, "uRes"), cam: gl.getUniformLocation(p, "uCam"), front: gl.getUniformLocation(p, "uFront") };
  return {
    data, stride, vao, buffer,
    draw(n: number, w: number, h: number, cam: number[], front = -9) {
      gl.useProgram(p); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * stride);
      gl.uniform2f(u.res, w, h); gl.uniform4f(u.cam, cam[0], cam[1], cam[2], cam[3]); if (u.front) gl.uniform1f(u.front, front);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    },
  };
}

export type EngineOptions = { lift?: number; tier?: Tier; freeze?: number; onLost?: () => void; onTier?: (t: Tier) => void };

/** Draws into `canvas` until `stop()`. Returns null when WebGL2 is not available. */
export function startEngine(canvas: HTMLCanvasElement, options: EngineOptions = {}) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  let tier: Tier = options.tier ?? startTier(nav.hardwareConcurrency, nav.deviceMemory, canvas.clientWidth, nav.connection?.saveData);
  const net = buildNetwork();
  const { nodes, edges, adjacent } = net;
  let lineProgram: WebGLProgram, dotProgram: WebGLProgram;
  try { lineProgram = program(gl, LINE_VS, LINE_FS); dotProgram = program(gl, DOT_VS, DOT_FS); } catch { return null; }
  const MAX_DOTS = nodes.length + 240 + 22;
  const lines = batch(gl, lineProgram, [["a", 3], ["b", 3], ["s", 4], ["wave", 1]], edges.length);
  const dots = batch(gl, dotProgram, [["a", 3], ["s", 3]], MAX_DOTS);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);

  const rnd = random(99);
  const at = new Float32Array(nodes.length * 3), born = new Float32Array(nodes.length), flash = new Float32Array(nodes.length);
  const dust = Array.from({ length: 240 }, () => ({ x: (rnd() - .5) * 3.2, y: (rnd() - .5) * 2.6, z: (rnd() - .5) * 1.8, v: .01 + rnd() * .035, k: rnd() }));
  const pulses = Array.from({ length: 22 }, (_, i) => ({ edge: 0, from: 0, t: -i * .17, speed: .9 + rnd() * 1.5 }));
  const send = (p: (typeof pulses)[number], node: number) => {
    const max = QUALITY[tier].maxTier, options = adjacent[node].filter((e) => edges[e].tier <= max && edges[e].group < 0 && e !== p.edge);
    p.edge = options.length ? options[Math.floor(rnd() * options.length)] : adjacent[node][0];
    p.from = node; p.t = 0;
  };
  pulses.forEach((p) => { const t = p.t; send(p, Math.floor(rnd() * 3)); p.t = t; });
  const pulseOn = new Float32Array(edges.length);

  let width = 0, height = 0, frame = 0, clock = options.freeze ?? 0, last = 0, total = 0, frames = 0, stopped = false;
  const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

  function draw(now: number) {
    if (stopped) return;
    const ms = last ? now - last : 16; last = now;
    const dt = Math.min(.05, ms / 1000);
    if (options.freeze === undefined) clock += dt;
    // Judge the device on real frames, once the first compile hiccups are past.
    if (++frames > 20 && options.tier === undefined) {
      total += ms;
      if (frames === 80) { const next = nextTier(tier, total / 60); if (next !== tier) { tier = next; options.onTier?.(tier); frames = 0; total = 0; } }
    }
    const q = QUALITY[tier], dpr = Math.min(window.devicePixelRatio || 1, q.dpr);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (w !== width || h !== height) { width = canvas.width = w; height = canvas.height = h; gl!.viewport(0, 0, w, h); }

    const { from, to, k } = phase(clock), A = net.states[from], B = net.states[to];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i], breathe = n.tier && n.side === undefined ? .011 : 0;
      for (let c = 0; c < 3; c++) at[i * 3 + c] = A[i * 3 + c] + (B[i * 3 + c] - A[i * 3 + c]) * k + Math.sin(clock * (.6 + n.seed) + n.seed * 30 + c * 2) * breathe;
      born[i] = smooth((clock - n.born) / .55);
      flash[i] = Math.max(0, flash[i] - dt * 2.2);
    }
    // One wave from all three corners every few breaths.
    const beat = (clock - INTRO_WAVE) % 9.5, front = clock > INTRO_WAVE && beat < 2.4 ? (beat / 2.4) * (net.maxDist + 1) : -9;

    pulseOn.fill(-1);
    const living = clock > 1.1;
    for (let i = 0; i < q.pulses && living; i++) {
      const p = pulses[i], e = edges[p.edge];
      p.t += dt * p.speed;
      if (p.t >= 1) { const end = e.a === p.from ? e.b : e.a; flash[end] = 1; send(p, end); }
      if (p.t >= 0) pulseOn[p.edge] = edges[p.edge].a === p.from ? p.t : 1 - p.t;
    }

    let n = 0;
    const scale = dpr;
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (e.tier > q.maxTier) continue;
      const grow = smooth((clock - e.born) / .7);
      if (!grow) continue;
      // Spare connections belong to some states and not others.
      const seen = e.group < 0 ? 1 : (from % 3 === e.group ? 1 - k : 0) + (to % 3 === e.group ? k : 0);
      if (seen < .02) continue;
      const o = n++ * lines.stride, d = lines.data;
      for (let c = 0; c < 3; c++) { d[o + c] = at[e.a * 3 + c]; d[o + 3 + c] = at[e.b * 3 + c]; }
      d[o + 6] = [1.5, 1.15, .85, .65][e.tier] * scale;
      d[o + 7] = [.85, .46, e.group < 0 ? .27 : .17, .16][e.tier] * seen * (.9 + .1 * Math.sin(clock * .8 + i));
      d[o + 8] = pulseOn[i]; d[o + 9] = grow; d[o + 10] = e.dist;
    }
    const lineCount = n;

    n = 0;
    const dot = (x: number, y: number, z: number, size: number, alpha: number, soft = 0) => {
      const o = n++ * dots.stride, d = dots.data;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size * scale; d[o + 4] = alpha; d[o + 5] = soft;
    };
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (node.tier > q.maxTier || !born[i]) continue;
      const big = [4.6, 3.6, 2.1, 1.05][node.tier];
      // Small nodes come and go; the three corners never dim.
      const life = node.tier === 3 ? .35 + .65 * smooth(Math.sin(clock * .5 + node.seed * 20) + .7) : 1;
      const glow = [1, .95, .7, .5][node.tier] * life + flash[i] * .7;
      dot(at[i * 3], at[i * 3 + 1], at[i * 3 + 2], big * born[i] * (1 + flash[i] * .35), glow * born[i]);
    }
    for (let i = 0; i < q.pulses && living; i++) {
      const p = pulses[i], e = edges[p.edge];
      if (p.t < 0) continue;
      const end = e.a === p.from ? e.b : e.a;
      dot(at[p.from * 3] + (at[end * 3] - at[p.from * 3]) * p.t, at[p.from * 3 + 1] + (at[end * 3 + 1] - at[p.from * 3 + 1]) * p.t, at[p.from * 3 + 2] + (at[end * 3 + 2] - at[p.from * 3 + 2]) * p.t, 1.7, .9);
    }
    const appear = smooth(clock / 1.2);
    for (let i = 0; i < q.particles; i++) {
      const d = dust[i];
      d.y += d.v * dt; if (d.y > 1.3) d.y = -1.3;
      dot(d.x + Math.sin(clock * .2 + d.k * 20) * .05, d.y, d.z, .5 + d.k * d.k * 1.8, (.1 + .22 * d.k) * appear, 1);
    }

    // The camera drifts but never turns far enough to lose the triangle.
    const settle = smooth(clock / 3);
    const cam = [
      (Math.sin(clock * .33) * .34 + Math.sin(clock * .13) * .12) * settle + (1 - settle) * -.42,
      Math.sin(clock * .21) * .07 * settle + (1 - settle) * .2,
      Math.min(width / 2.45, height / 2.3) * (.9 + .1 * settle),
      options.lift ?? .5,
    ];
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    lines.draw(lineCount, width, height, cam, front);
    dots.draw(n, width, height, cam);
    if (options.freeze === undefined) frame = requestAnimationFrame(draw);
  }

  const run = () => { cancelAnimationFrame(frame); last = 0; if (!document.hidden && !stopped) frame = requestAnimationFrame(draw); };
  const hidden = () => (document.hidden ? cancelAnimationFrame(frame) : run());
  const lost = (e: Event) => { e.preventDefault(); stopped = true; cancelAnimationFrame(frame); options.onLost?.(); };
  document.addEventListener("visibilitychange", hidden);
  canvas.addEventListener("webglcontextlost", lost);
  const resized = options.freeze === undefined ? null : new ResizeObserver(run);
  resized?.observe(canvas);
  run();

  return {
    get tier() { return tier; },
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      resized?.disconnect();
      document.removeEventListener("visibilitychange", hidden);
      canvas.removeEventListener("webglcontextlost", lost);
      for (const b of [lines, dots]) { gl.deleteVertexArray(b.vao); gl.deleteBuffer(b.buffer); }
      gl.deleteProgram(lineProgram); gl.deleteProgram(dotProgram);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
const INTRO_WAVE = 2.8;

