// The little that everything 3D on the website shares: matrices, and starting the graphics chip without holding the page up.
const { sin, cos, hypot } = Math;
// a matrix is three directions and a place, as 16 numbers
export const mul = (a, b) => { const m = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) m[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return m; };
export const place = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, x, y, z, 1]);
export const turnY = (a) => new Float32Array([cos(a), 0, -sin(a), 0, 0, 1, 0, 0, sin(a), 0, cos(a), 0, 0, 0, 0, 1]);
export const turnX = (a) => new Float32Array([1, 0, 0, 0, 0, cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1]);
export const turnZ = (a) => new Float32Array([cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export const all = (...m) => m.reduce(mul);
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));

// The chip prepares its programs in the background; asking "are you done?" too early would stop the page until it is
export async function program(gl, vertex, fragment) {
  const p = gl.createProgram(), later = gl.getExtension("KHR_parallel_shader_compile");
  for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p); if (later) for (let i = 0; i < 400 && !gl.isContextLost() && !gl.getProgramParameter(p, later.COMPLETION_STATUS_KHR); i++) await wait(16); else await wait(60);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("3D: " + gl.getProgramInfoLog(p)); return p;
}
export const context = (el, more) => el.getContext("webgl2", { alpha: true, antialias: true, failIfMajorPerformanceCaveat: true, ...more }); // a phone that would draw 3D with its processor keeps the still pictures
