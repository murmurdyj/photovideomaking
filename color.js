/* 調色：畫面預覽、匯出 LUT、輸出影片都用同一份 33×33×33 的對照表，所以看到的就是輸出的。 */
'use strict';
const N = 33;
const LINE = [[0, 0], [1, 1]];
const FRESH = { ev: 0, con: 0, hi: 0, sh: 0, sat: 0, temp: 0, tint: 0, look: 'none', mix: 100, curves: { m: LINE, r: LINE, g: LINE, b: LINE } };
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const satu = (o, k) => { const l = lum(o[0], o[1], o[2]); for (let i = 0; i < 3; i++) o[i] = l + (o[i] - l) * k; };
const contrast = (o, k) => { for (let i = 0; i < 3; i++) o[i] = (o[i] - 0.5) * k + 0.5; };
const plus = (o, r, g, b) => { o[0] += r; o[1] += g; o[2] += b; };
const LOOKS = [
  ['none', '原色', () => {}],
  ['clear', '自然清透', (o) => { contrast(o, 1.08); satu(o, 1.12); plus(o, 0.015, 0.02, 0.03); }],
  ['warm', '暖調日常', (o) => { satu(o, 1.08); o[0] *= 1.08; o[2] *= 0.88; plus(o, 0.02, 0.015, 0); }],
  ['teal', '青橘電影', (o) => { const l = lum(o[0], o[1], o[2]); contrast(o, 1.15); plus(o, (l - 0.45) * 0.28, (l - 0.5) * 0.02, (0.45 - l) * 0.28); }],
  ['film', '底片褪色', (o) => { contrast(o, 0.82); satu(o, 0.78); plus(o, 0.06, 0.035, 0.01); }],
  ['cool', '冷調都會', (o) => { contrast(o, 1.12); satu(o, 0.75); o[0] *= 0.93; o[2] *= 1.1; }],
  ['mono', '黑白', (o) => { satu(o, 0); contrast(o, 1.18); }],
  // 社群流行風格：顏色是參考趨勢文章的描述自己調的，不是任何 App 的原廠濾鏡
  ['y2k', '千禧數位相機', (o) => { contrast(o, 1.16); satu(o, 1.2); const l = lum(o[0], o[1], o[2]); plus(o, 0.035 + l * 0.03, 0.025, 0.045 - l * 0.01); o[1] += Math.max(0, o[2] - o[0]) * 0.14; }],
  ['pop', '2016 鮮豔', (o) => { contrast(o, 1.14); satu(o, 1.42); plus(o, 0.025, 0.012, -0.01); }],
  ['sunny', '復古暖陽', (o) => { const l = lum(o[0], o[1], o[2]); contrast(o, 0.86); satu(o, 0.92); plus(o, 0.08 + l * 0.03, 0.05, 0.035 - l * 0.075); }],
  ['moody', '暗調氛圍', (o) => { const l = lum(o[0], o[1], o[2]); satu(o, 0.72); contrast(o, 1.12); plus(o, -0.065 + l * 0.05, -0.05 + l * 0.02, -0.035 - l * 0.03); }],
  ['gold', '金色燭光', (o) => { const l = lum(o[0], o[1], o[2]); contrast(o, 1.18); satu(o, 1.05); plus(o, -0.02 + l * 0.11, -0.03 + l * 0.045, -0.04 - l * 0.09); }],
  ['cream', '奶油柔和', (o) => { contrast(o, 0.88); satu(o, 0.8); plus(o, 0.13, 0.11, 0.07); }],
  ['pastel', '粉嫩柔光', (o) => { contrast(o, 0.82); satu(o, 0.92); plus(o, 0.155, 0.11, 0.135); }],
  ['clean', '冷白乾淨', (o) => { contrast(o, 1.03); satu(o, 0.86); plus(o, 0.045, 0.055, 0.075); }],
  ['pale', '日系淡彩', (o) => { contrast(o, 0.78); satu(o, 0.8); plus(o, 0.09, 0.11, 0.12); }],
  ['jair', '日系空氣感', (o) => { contrast(o, 0.86); satu(o, 0.88); plus(o, 0.115, 0.135, 0.15); }],
  ['jblue', '日系藍調', (o) => { const l = lum(o[0], o[1], o[2]); contrast(o, 0.9); satu(o, 0.86); plus(o, 0.02 + l * 0.05, 0.065 + l * 0.02, 0.15 - l * 0.05); }],
  ['jgreen', '日系底片綠', (o) => { const l = lum(o[0], o[1], o[2]); contrast(o, 0.88); satu(o, 0.84); plus(o, 0.045 + l * 0.045, 0.095, 0.075 - l * 0.035); }],
  ['jsun', '日系午後', (o) => { const l = lum(o[0], o[1], o[2]); contrast(o, 0.88); satu(o, 0.95); plus(o, 0.1 + l * 0.025, 0.09, 0.075 - l * 0.055); }],
  ['soda', '汽水清涼', (o) => { contrast(o, 1.06); satu(o, 1.26); plus(o, 0.005, 0.055, 0.075); }],
  ['peach', '蜜桃元氣', (o) => { contrast(o, 1.0); satu(o, 1.16); plus(o, 0.1, 0.045, 0.05); }],
  ['candy', '糖果繽紛', (o) => { contrast(o, 0.96); satu(o, 1.4); plus(o, 0.075, 0.045, 0.085); }],
  ['summer', '夏日艷陽', (o) => { const l = lum(o[0], o[1], o[2]); contrast(o, 1.08); satu(o, 1.28); plus(o, 0.05 + l * 0.02, 0.05, 0.02 - l * 0.04); }],
  ['mint', '薄荷果凍', (o) => { const l = lum(o[0], o[1], o[2]); contrast(o, 0.94); satu(o, 1.14); plus(o, 0.02 + l * 0.05, 0.095, 0.085 - l * 0.02); }]
];
const GROUPS = { none: '基本', y2k: '社群流行', pale: '日系', soda: '年輕活潑' };      // 每組從哪個濾鏡開始
const clamp1 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;

function curveTable(pts) {
  const n = pts.length, dx = [], m = [], t = [], out = new Float32Array(1025);
  for (let i = 0; i < n - 1; i++) { dx[i] = Math.max(1e-4, pts[i + 1][0] - pts[i][0]); m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 2 / (1 / m[i - 1] + 1 / m[i]);
  for (let k = 0; k <= 1024; k++) {
    const x = k / 1024; let y;
    if (x <= pts[0][0]) y = pts[0][1]; else if (x >= pts[n - 1][0]) y = pts[n - 1][1]; else {
      let i = 0; while (x > pts[i + 1][0]) i++;
      const u = (x - pts[i][0]) / dx[i], u2 = u * u, u3 = u2 * u;
      y = (2 * u3 - 3 * u2 + 1) * pts[i][1] + (u3 - 2 * u2 + u) * dx[i] * t[i] + (3 * u2 - 2 * u3) * pts[i + 1][1] + (u3 - u2) * dx[i] * t[i + 1];
    }
    out[k] = clamp1(y);
  }
  return out;
}
const readCurve = (c, v) => { const x = clamp1(v) * 1024, i = Math.min(1023, x | 0); return c[i] + (c[i + 1] - c[i]) * (x - i); };

function lookup(cube, o) {
  const n = cube.n, D = cube.d, w = n * n, p = [0, 0, 0], q = [0, 0, 0];
  for (let i = 0; i < 3; i++) { const v = clamp1(o[i]) * (n - 1); q[i] = Math.min(n - 2, v | 0); p[i] = v - q[i]; }
  const at = (q[2] * w + q[1] * n + q[0]) * 3;
  for (let i = 0; i < 3; i++) {
    const f = (k) => D[at + k * 3 + i], x = p[0], y = p[1];
    const a = (f(0) * (1 - x) + f(1) * x) * (1 - y) + (f(n) * (1 - x) + f(n + 1) * x) * y;
    const b = (f(w) * (1 - x) + f(w + 1) * x) * (1 - y) + (f(w + n) * (1 - x) + f(w + n + 1) * x) * y;
    o[i] = a + (b - a) * p[2];
  }
}

function bake(c, cubes) {
  const gain = Math.pow(2, c.ev / 60), k = 1 + c.con / 130, S = 1 + c.sat / 100, tr = 1 + c.temp / 420, tb = 1 - c.temp / 420, tg = 1 - c.tint / 420, hi = c.hi / 330, sh = c.sh / 330, mix = c.mix / 100;
  const own = LOOKS.find((l) => l[0] === c.look), cube = cubes[c.look], fn = own ? own[2] : cube ? (o) => lookup(cube, o) : null;
  const M = curveTable(c.curves.m), C = [c.curves.r, c.curves.g, c.curves.b].map(curveTable), d = new Float32Array(N * N * N * 3), o = [0, 0, 0];
  let at = 0;
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
    o[0] = r / (N - 1) * gain * tr; o[1] = g / (N - 1) * gain * tg; o[2] = b / (N - 1) * gain * tb;
    const l = Math.min(1, lum(o[0], o[1], o[2])), up = hi * l * l + sh * (1 - l) * (1 - l);
    plus(o, up, up, up); contrast(o, k); satu(o, S);
    if (fn && mix && c.look !== 'none') { const x = o[0], y = o[1], z = o[2]; fn(o); o[0] = x + (o[0] - x) * mix; o[1] = y + (o[1] - y) * mix; o[2] = z + (o[2] - z) * mix; }
    for (let j = 0; j < 3; j++) d[at++] = readCurve(C[j], readCurve(M, o[j]));
  }
  return { n: N, d };
}

function cubeText(lut) {
  const out = ['LUT_3D_SIZE ' + lut.n], d = lut.d;
  for (let i = 0; i < d.length; i += 3) out.push(d[i].toFixed(6) + ' ' + d[i + 1].toFixed(6) + ' ' + d[i + 2].toFixed(6));
  return out.join('\n') + '\n';
}

function parseCube(text) {
  const n = Number((text.match(/^\s*LUT_3D_SIZE\s+(\d+)/m) || [])[1]);
  if (!(n >= 2 && n <= 129)) return null;
  const range = (k, v) => { const m = text.match(new RegExp('^\\s*' + k + '\\s+(.+)$', 'm')); return m ? m[1].trim().split(/\s+/).map(Number) : v; };
  const lo = range('DOMAIN_MIN', [0, 0, 0]), hi = range('DOMAIN_MAX', [1, 1, 1]);
  if (lo.some((v) => v !== 0) || hi.some((v) => v !== 1)) return null;
  const d = new Float32Array(n * n * n * 3); let at = 0;
  for (const row of text.split('\n')) {
    if (!/^\s*[-+.\d]/.test(row)) continue;
    const p = row.trim().split(/\s+/).map(Number);
    if (p.length !== 3 || !p.every(Number.isFinite) || at + 3 > d.length) return null;
    d[at++] = p[0]; d[at++] = p[1]; d[at++] = p[2];
  }
  return at === d.length ? { n, d } : null;
}

class Preview {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, preserveDrawingBuffer: true });
    this.canvas = canvas;
    if (!gl) throw new Error('webgl2');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nout vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp sampler3D;in vec2 uv;out vec4 o;uniform sampler2D v;uniform sampler3D l;uniform float s;void main(){vec3 c=texture(v,uv).rgb;float n=' + N + '.;vec3 g=texture(l,c*(n-1.)/n+.5/n).rgb;o=vec4(uv.x<s?c:g,1);}'));
    gl.linkProgram(p); gl.useProgram(p);
    this.split = gl.getUniformLocation(p, 's');
    gl.uniform1i(gl.getUniformLocation(p, 'v'), 0); gl.uniform1i(gl.getUniformLocation(p, 'l'), 1);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const tex = (unit, kind) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, gl.createTexture()); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) if (kind === gl.TEXTURE_3D || w !== gl.TEXTURE_WRAP_R) gl.texParameteri(kind, w, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR); };
    tex(0, gl.TEXTURE_2D); tex(1, gl.TEXTURE_3D);
  }
  setLut(lut) {
    const gl = this.gl, n = lut.n, a = new Float32Array(n * n * n * 4);
    for (let i = 0, j = 0; i < lut.d.length; i += 3, j += 4) { a[j] = lut.d[i]; a[j + 1] = lut.d[i + 1]; a[j + 2] = lut.d[i + 2]; a[j + 3] = 1; }
    gl.activeTexture(gl.TEXTURE1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, n, n, n, 0, gl.RGBA, gl.FLOAT, a);
  }
  paint(src) {      // 把整張畫布套上目前的調色，大小不變
    const gl = this.gl, c = this.canvas; if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height; }
    gl.viewport(0, 0, c.width, c.height); gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.uniform1f(this.split, -1); gl.drawArrays(gl.TRIANGLES, 0, 3); return c;
  }
  draw(video, split) {
    const gl = this.gl, w = video.videoWidth, h = video.videoHeight;
    if (!w || video.readyState < 2) return false;
    const k = Math.min(1, 1280 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    gl.viewport(0, 0, W, H); gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    gl.uniform1f(this.split, split ? 0.5 : -1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
}

function autoColor(d) {
  let r = 0, g = 0, b = 0, n = 0; const ls = [];
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; ls.push(lum(d[i], d[i + 1], d[i + 2]) / 255); }
  ls.sort((x, y) => x - y);
  const lim = (v, m) => Math.round(Math.max(-m, Math.min(m, v))), mid = ls[n >> 1], span = ls[Math.floor(n * 0.98)] - ls[Math.floor(n * 0.02)];
  return { ev: lim(Math.log2(0.48 / Math.max(0.05, mid)) * 35, 50), con: lim((0.88 / Math.max(0.2, span) - 1) * 90, 40), temp: lim((b - r) / n * 0.7, 40), tint: lim((g - (r + b) / 2) / n * 0.6, 25), sat: 8, hi: 0, sh: 0 };
}
