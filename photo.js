/* 照片編輯：全部在瀏覽器裡算，原始照片不會被改到。電腦版和手機版用同一份。
   座標有兩種：「原圖」是照片本身的像素，「成品」是裁切旋轉後的像素。筆跡、文字、貼圖都記在成品座標。 */
'use strict';
(() => {
const TOUCH = matchMedia('(pointer:coarse)').matches, MAX = TOUCH ? 16700000 : 60000000;      // 手機瀏覽器的畫布上限約 1670 萬像素
const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const pen2d = (c, read) => c.getContext('2d', read ? { willReadFrequently: true } : undefined);
const clip = (v, a, b) => v < a ? a : v > b ? b : v;
const GEO = { rot: 0, flip: false, ang: 0, crop: [0, 0, 1, 1] }, FX = { smooth: 0, bright: 0, sharp: 0, vig: 0, grain: 0 };
const TOOLS = [['crop', '裁切'], ['look', '濾鏡'], ['tune', '調整'], ['skin', '美膚'], ['heal', '消除'], ['draw', '畫筆'], ['text', '文字'], ['stick', '貼圖']];
const PENS = [['pen', '筆'], ['marker', '螢光筆'], ['neon', '霓虹'], ['mosaic', '馬賽克'], ['erase', '橡皮擦']];
const INK = ['#ffffff', '#1c1c22', '#ff5a5f', '#ff9f1c', '#ffd93d', '#4cd17d', '#38b6ff', '#8b6cff', '#ff8fc7'];
const CROPS = [['free', '自由'], ['orig', '原比例'], ['1', '1:1'], ['0.8', '4:5'], ['0.75', '3:4'], ['0.5625', '9:16'], ['1.3333', '4:3'], ['1.7778', '16:9']];
const EMOJI = '😀 😂 🥹 😍 🥰 😎 🤩 🥳 😭 😱 🤔 😴 👍 👏 🙏 💪 🫶 👀 ❤️ 💕 ✨ ⭐ 🔥 🎉 🎂 🎁 🌸 🌈 ☀️ 🌙 🍀 🐶 🐱 🐰 🐻 🦊 🍓 🍑 🍜 🍰 ☕ 🍻 🎵 🎸 📷 ✈️ 🏠 💡'.split(' ');
/* 圖案都畫在 100×100 的格子裡，中心在 (0,0) */
const star = (n, a, b) => 'M' + [...Array(n * 2)].map((_, i) => { const r = i % 2 ? b : a, t = i * Math.PI / n - Math.PI / 2; return (r * Math.cos(t)).toFixed(1) + ' ' + (r * Math.sin(t)).toFixed(1); }).join('L') + 'Z';
const SHAPE = {
  heart: ['愛心', 'M0 42C-58 6-46-38-20-38C-8-38 0-28 0-20C0-28 8-38 20-38C46-38 58 6 0 42Z', '#ff5a7a'], star: ['星星', star(5, 46, 21), '#ffd93d'], spark: ['閃亮', 'M0-46C4-12 12-4 46 0C12 4 4 12 0 46C-4 12-12 4-46 0C-12-4-4-12 0-46Z', '#fff3a8'], burst: ['爆炸', star(12, 48, 34), '#ff9f1c'],
  talk: ['對話框', 'M-34-38H34A12 12 0 0 1 46-26V10A12 12 0 0 1 34 22H-6L-24 42L-22 22H-34A12 12 0 0 1-46 10V-26A12 12 0 0 1-34-38Z', '#ffffff'], cloud: ['想法', 'M-28 26A20 20 0 0 1-34-12A24 24 0 0 1 8-30A20 20 0 0 1 38-6A17 17 0 0 1 28 26ZM-26 34a5 5 0 1 0 .1 0ZM-38 42a3 3 0 1 0 .1 0Z', '#ffffff'],
  arrow: ['箭頭', 'M-46-10H8V-30L46 0L8 30V10H-46Z', '#ff5a5f'], curve: ['彎箭頭', 'M-44 34C-44-10-14-24 12-22V-42L46-10L12 20V2C-10 0-28 8-30 34Z', '#38b6ff'], ring: ['圈起來', 'M0-34C32-34 48-18 48 0S30 34 0 34S-48 18-48 0S-30-34 0-34ZM0-27C-28-27-41-14-41 0S-28 27 0 27S41 14 41 0S28-27 0-27Z', '#ff5a5f'],
  tape: ['紙膠帶', 'M-48-13L-44-9L-48-5L-44-1L-48 3L-44 7L-48 13H48L44 9L48 5L44 1L48-3L44-7L48-13Z', '#f7c6d9'], flower: ['小花', [0, 1, 2, 3, 4].map((i) => { const t = i * Math.PI * .4 - Math.PI / 2, x = 24 * Math.cos(t), y = 24 * Math.sin(t); return `M${(x - 20).toFixed(1)} ${y.toFixed(1)}a20 20 0 1 0 40 0a20 20 0 1 0-40 0Z`; }).join(''), '#ff8fc7'], check: ['打勾', 'M-44 4L-30-12L-10 10L30-36L46-22L-10 40Z', '#4cd17d'],
  cross: ['叉叉', 'M-38-24L-24-38L0-14L24-38L38-24L14 0L38 24L24 38L0 14L-24 38L-38 24L-14 0Z', '#ff5a5f'], bubble: ['圓形', 'M-44 0a44 44 0 1 0 88 0a44 44 0 1 0-88 0Z', '#8b6cff'], label: ['標籤', 'M-46-20H30L48 0L30 20H-46Z', '#ffd93d'], bolt: ['閃電', 'M10-46L-30 8H-4L-12 46L30-10H4Z', '#ffd93d']
};
const paths = {}; const pathOf = (id) => paths[id] || (paths[id] = new Path2D(SHAPE[id][1]));

let ph = null, tool = 'look', past = [], next = [], lastKey = '', lastAt = 0, edited = false;       // 目前的照片與復原紀錄
let view = { k: 1, x: 0, y: 0 }, level = 0, raf = 0, sel = null, brush = { kind: 'pen', c: '#ff5a5f', w: 26, heal: 30 }, ratio = 'free', live = null, hover = null, before = false, stickTab = 'emoji';
let lens = null, work = null, under = null, skin = null, skinFrame = null, lutNow = null, lutKey = '';

// ---------- 位置換算 ----------
const turned = (g, b) => g.rot % 2 ? [b.height, b.width] : [b.width, b.height];
function plan(g, b, whole) {
  const [W, H] = turned(g, b), t = g.ang * Math.PI / 180, s = Math.abs(Math.sin(t)), c = Math.cos(t), z = Math.max(c + s * H / W, c + s * W / H), [x0, y0, x1, y1] = whole ? [0, 0, 1, 1] : g.crop;
  return { m: new DOMMatrix().translate(W / 2 - x0 * W, H / 2 - y0 * H).scale(z).rotate(g.ang).scale(g.flip ? -1 : 1, 1).rotate(g.rot * 90).translate(-b.width / 2, -b.height / 2), w: Math.max(1, Math.round((x1 - x0) * W)), h: Math.max(1, Math.round((y1 - y0) * H)) };
}
const at = (m, p) => [m.a * p[0] + m.c * p[1] + m.e, m.b * p[0] + m.d * p[1] + m.f];
const put = (x, m) => x.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
function carry(items, T) {      // 裁切或旋轉之後，筆跡和貼圖跟著照片走
  const k = Math.sqrt(Math.abs(T.a * T.d - T.b * T.c)), mir = T.a * T.d - T.b * T.c < 0, turn1 = mir ? Math.atan2(-T.b, -T.a) : Math.atan2(T.b, T.a);
  return items.map((i) => i.t === 'line' ? { ...i, pts: i.pts.map((p) => at(T, p)), w: i.w * k, er: i.er.map((e) => ({ w: e.w * k, pts: e.pts.map((p) => at(T, p)) })) } : { ...i, x: at(T, [i.x, i.y])[0], y: at(T, [i.x, i.y])[1], k: i.k * k, a: turn1 + (mir ? -i.a : i.a) });
}
function setGeo(g) { const a = plan(ph.geo, ph.base), b = plan(g, ph.base); ph.items = carry(ph.items, b.m.multiply(a.m.inverse())); ph.geo = g; pick(sel && ph.items[ph.items.findIndex((i) => i.id === sel.id)]); skinFrame = null; }

// ---------- 復原 ----------
const shot1 = () => ({ geo: ph.geo, col: ph.col, fx: ph.fx, items: ph.items });
function mark(key, patch) {
  const t = Date.now(); edited = true; if (key && key === lastKey && t - lastAt < 700 && !patch) { lastAt = t; return; } lastKey = key || ''; lastAt = t;
  past.push({ ...shot1(), patch }); next = []; let px = 0; for (let i = past.length - 1; i >= 0; i--) { px += past[i].patch ? past[i].patch.old.width * past[i].patch.old.height : 0; if (px > 3e7 || past.length - i > 60) { past.splice(0, i + 1); break; } } bars();
}
function travel(from, to) {
  if (!from.length || live) return; const e = from.pop(), now1 = shot1();
  if (e.patch) { const x = pen2d(ph.base), p = e.patch, old = x.getImageData(p.x, p.y, p.old.width, p.old.height); x.putImageData(p.old, p.x, p.y); now1.patch = { ...p, old }; skin = skinFrame = null; }
  to.push(now1); const g = e.geo !== ph.geo; Object.assign(ph, { geo: e.geo, col: e.col, fx: e.fx, items: e.items }); col = ph.col; dot = -1; lastKey = ''; if (g) { skinFrame = null; view = { k: 1, x: 0, y: 0 }; } pick(sel && ph.items.find((i) => i.id === sel.id)); panelUi(); bars(); need(3);
}

// ---------- 顯示卡：調色、美膚、銳利、暗角、顆粒 ----------
class Lens {
  constructor() {
    const cv = this.canvas = document.createElement('canvas'), gl = this.gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }); if (!gl) throw new Error('這個瀏覽器沒辦法編輯照片，請更新瀏覽器，或改用 Chrome、Edge、Safari。');
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (lens === this) { lens = null; lutKey = ''; setTimeout(() => need(3), 300); } });
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }, p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nout vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;precision highp sampler3D;in vec2 uv;out vec4 o;
uniform sampler2D v,d,m;uniform sampler3D l;uniform vec4 box;uniform vec2 st,cells;uniform float smo,bri,sha,vig,gra;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 p=box.xy+uv*box.zw;if(p.x<0.||p.y<0.||p.x>1.||p.y>1.){o=vec4(0);return;}
vec3 t=texture(v,uv).rgb,c=t;
if(smo>0.)c+=(texture(d,p).rgb-128./255.)*.5*smo;
if(bri>0.){float k=texture(m,p).r*bri;c+=k*c*(1.-c)*vec3(.62,.66,.72);}
if(sha>0.){vec3 b=vec3(0);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 e=vec2(i,j)*st;vec2 q=box.xy+(uv+e)*box.zw;b+=(q.x<0.||q.y<0.||q.x>1.||q.y>1.)?t:texture(v,uv+e).rgb;}c+=(t-b/9.)*sha*1.8;}
float n=${N}.;c=texture(l,clamp(c,0.,1.)*(n-1.)/n+.5/n).rgb;
if(vig>0.){vec2 q=p*2.-1.;c*=1.-vig*.8*smoothstep(.35,1.9,dot(q,q));}
if(gra>0.){float g=(hash(floor(p*cells))+hash(floor(p*cells)+71.7)-1.);float y=dot(c,vec3(.2126,.7152,.0722));c+=g*gra*.2*(1.-.6*abs(2.*y-1.));}
o=vec4(clamp(c,0.,1.),1);}`));
    gl.linkProgram(p); gl.useProgram(p); this.u = {}; for (const n of ['v', 'd', 'm', 'l', 'box', 'st', 'cells', 'smo', 'bri', 'sha', 'vig', 'gra']) this.u[n] = gl.getUniformLocation(p, n);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); ['v', 'd', 'm', 'l'].forEach((n, i) => { const kind = n === 'l' ? gl.TEXTURE_3D : gl.TEXTURE_2D; gl.uniform1i(this.u[n], i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(kind, gl.createTexture()); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, ...(n === 'l' ? [gl.TEXTURE_WRAP_R] : [])]) gl.texParameteri(kind, w, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR); });
  }
  load(unit, src) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); }
  lut(t) { const gl = this.gl, n = t.n, a = new Float32Array(n * n * n * 4); for (let i = 0, j = 0; i < t.d.length; i += 3, j += 4) { a[j] = t.d[i]; a[j + 1] = t.d[i + 1]; a[j + 2] = t.d[i + 2]; a[j + 3] = 1; } gl.activeTexture(gl.TEXTURE3); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, n, n, n, 0, gl.RGBA, gl.FLOAT, a); }
  draw(src, box, f, fx, scale) {      // box：這塊畫布對應到成品的哪個範圍；scale：成品 1 像素在這裡是幾像素
    const gl = this.gl, c = this.canvas, u = this.u, long = Math.max(f.w, f.h), r = Math.max(1, long * scale / 1800); if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height; }
    gl.viewport(0, 0, c.width, c.height); this.load(0, src); gl.uniform4f(u.box, ...box); gl.uniform2f(u.st, r / src.width, r / src.height); gl.uniform2f(u.cells, 1500 * f.w / long, 1500 * f.h / long);
    for (const [n, k] of [['smo', 'smooth'], ['bri', 'bright'], ['sha', 'sharp'], ['vig', 'vig'], ['gra', 'grain']]) gl.uniform1f(u[n], fx[k] / 100); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); return c;
  }
}
const needSkin = () => ph.fx.smooth > 0 || ph.fx.bright > 0;
function box2(a, w, h, r) {      // 方框平均，橫直各一次
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) { let s = 0, n = 0; const q = y * w; for (let x = 0; x < Math.min(r, w); x++) { s += a[q + x]; n++; } for (let x = 0; x < w; x++) { if (x + r < w) { s += a[q + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[q + x - r - 1]; n--; } t[q + x] = s / n; } }
  const s = new Float32Array(w); let n = 0; for (let y = 0; y < Math.min(r, h); y++) { n++; for (let x = 0; x < w; x++) s[x] += t[y * w + x]; }
  for (let y = 0; y < h; y++) { if (y + r < h) { n++; const q = (y + r) * w; for (let x = 0; x < w; x++) s[x] += t[q + x]; } if (y - r - 1 >= 0) { n--; const q = (y - r - 1) * w; for (let x = 0; x < w; x++) s[x] -= t[q + x]; } const q = y * w; for (let x = 0; x < w; x++) o[q + x] = s[x] / n; }
  return o;
}
/* 美膚：找出膚色範圍，用保邊平滑算出「要抹掉多少不均勻」，只加這個差值，所以毛孔和髮絲的細節還在 */
function findSkin(base) {
  const k = Math.min(1, 720 / Math.max(base.width, base.height)), c = make(base.width * k, base.height * k), x = pen2d(c, true), w = c.width, h = c.height, n = w * h; x.imageSmoothingQuality = 'high'; x.drawImage(base, 0, 0, w, h);
  const im = x.getImageData(0, 0, w, h), p = im.data, r = Math.max(4, Math.round(Math.max(w, h) * .016)), eps = .0036, mk = new Float32Array(n), ramp = (v, a, b, s) => clip(Math.min(v - a, b - v) / s + 1, 0, 1);
  for (let i = 0; i < n; i++) { const R = p[i * 4], G = p[i * 4 + 1], B = p[i * 4 + 2], cb = 128 - .169 * R - .331 * G + .5 * B, cr = 128 + .5 * R - .419 * G - .081 * B; mk[i] = ramp(cb, 80, 124, 6) * ramp(cr, 136, 170, 6) * clip((Math.max(R, G, B) - 45) / 30, 0, 1); }
  const soft = box2(box2(mk, w, h, Math.max(2, r >> 1)), w, h, Math.max(2, r >> 1)), D = make(w, h), M = make(w, h), dx = pen2d(D), di = dx.createImageData(w, h), mi = dx.createImageData(w, h);
  for (let ch1 = 0; ch1 < 3; ch1++) {
    const a = new Float32Array(n), q = new Float32Array(n); for (let i = 0; i < n; i++) { a[i] = p[i * 4 + ch1] / 255; q[i] = a[i] * a[i]; }
    const m = box2(a, w, h, r), s = box2(q, w, h, r), A = new Float32Array(n), B = new Float32Array(n); for (let i = 0; i < n; i++) { const v = Math.max(0, s[i] - m[i] * m[i]); A[i] = v / (v + eps); B[i] = m[i] * (1 - A[i]); }
    const a2 = box2(A, w, h, r), b2 = box2(B, w, h, r); for (let i = 0; i < n; i++) di.data[i * 4 + ch1] = 128 + clip((a2[i] * a[i] + b2[i] - a[i]) * soft[i], -.25, .25) * 508;
  }
  for (let i = 0; i < n; i++) { mi.data[i * 4] = mi.data[i * 4 + 1] = mi.data[i * 4 + 2] = soft[i] * 255; mi.data[i * 4 + 3] = di.data[i * 4 + 3] = 255; }
  dx.putImageData(di, 0, 0); pen2d(M).putImageData(mi, 0, 0); return { D, M, k };
}
function skinTo(f) {      // 把美膚資料轉到成品的方向
  if (!skin) { skin = findSkin(ph.base); skinFrame = null; } const k = Math.min(1, 900 / Math.max(f.w, f.h)), out = [];
  for (const [src, fill] of [[skin.D, '#808080'], [skin.M, '#000']]) { const c = make(f.w * k, f.h * k), x = pen2d(c); x.fillStyle = fill; x.fillRect(0, 0, c.width, c.height); put(x, new DOMMatrix().scale(c.width / f.w, c.height / f.h).multiply(f.m).scale(ph.base.width / src.width, ph.base.height / src.height)); x.drawImage(src, 0, 0); out.push(c); }
  return out;
}
function prime(f, tag) {      // 對照表和美膚資料有變才重新載入
  if (!lens) { lens = new Lens(); lutKey = ''; lens.tag = ''; }
  const key = JSON.stringify(ph.col) + Boolean(cubes[ph.col.look]); if (key !== lutKey) { lutNow = bake(ph.col, cubes); lens.lut(lutNow); lutKey = key; }
  if (!needSkin()) { if (!lens.tag) { const c = make(1, 1); lens.load(1, c); lens.load(2, c); lens.tag = 'none'; } } else if (!skin || !skinFrame || lens.tag !== tag) { const [d, m] = skinTo(f); lens.load(1, d); lens.load(2, m); skinFrame = true; lens.tag = tag; }
}

// ---------- 筆跡、文字、貼圖 ----------
function trace(x, pts, w) {
  x.lineCap = x.lineJoin = 'round'; x.lineWidth = w; if (pts.length < 2 || pts.length === 2 && Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) < .01) { x.beginPath(); x.arc(pts[0][0], pts[0][1], w / 2, 0, 7); x.fill(); return; }
  x.beginPath(); x.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) x.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); x.lineTo(...pts[pts.length - 1]); x.stroke();
}
const texts = new Map();
const cardOf = (i) => ({ ...CARD0, text: i.text, style: i.style, font: '', hue: i.hue || 0, tall: Boolean(i.tall), move: 'none' });
function pictureOf(i, em) {      // 文字和表情先畫成一張小圖，記起來重複使用
  em = clip(Math.pow(1.3, Math.ceil(Math.log(Math.max(12, em)) / Math.log(1.3))), 16, 900); const key = [i.t, i.text, i.style, i.hue, i.tall, em | 0, pictureOf.fonts].join('|'); let c = texts.get(key); if (c) return c;
  if (i.t === 'emoji') { c = make(em * 1.4, em * 1.4); const x = pen2d(c); x.font = `${em}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(i.text, em * .7, em * .74); c = { cv: c, w: 1.4, h: 1.4 }; }
  else { const k = cardOf(i), s = styleOf(k), L = layout(k, s, fontOf(k, s)), w = L.w + L.h * Math.abs(Math.tan((s.lean || 0) * Math.PI / 180)) + .9, h = L.h + .9; em = Math.min(em, 4000 / Math.max(w, h)); c = make(w * em, h * em); drawCard(pen2d(c), k, s, em, c.width / 2, c.height / 2, null); c = { cv: c, w, h }; }
  if (texts.size > 24) texts.delete(texts.keys().next().value); texts.set(key, c); return c;
}
const extent = (i) => { if (i.t === 'shape') return [104, 104]; if (i.t === 'img') return [i.cv.width / Math.max(i.cv.width, i.cv.height), i.cv.height / Math.max(i.cv.width, i.cv.height)]; const p = pictureOf(i, 40); return i.t === 'emoji' ? [1.25, 1.25] : [p.w - .3, p.h - .3]; };
const local = (i) => new DOMMatrix().translate(i.x, i.y).rotate(i.a * 180 / Math.PI).scale(i.k);
function paintItem(x, S, i, pic) {
  const scale = Math.hypot(S.a, S.b);
  if (i.t === 'line') {
    x.strokeStyle = x.fillStyle = i.c; put(x, S);
    if (i.kind === 'marker') x.globalAlpha = .45;
    if (i.kind === 'neon') { x.shadowColor = i.c; x.shadowBlur = i.w * scale * 1.3; trace(x, i.pts, i.w); trace(x, i.pts, i.w); x.shadowBlur = 0; x.strokeStyle = x.fillStyle = '#fff'; trace(x, i.pts, i.w * .42); }
    else if (i.kind === 'mosaic') {
      x.strokeStyle = x.fillStyle = '#000'; trace(x, i.pts, i.w); x.globalCompositeOperation = 'source-in'; const [ox, oy] = at(S, [0, 0]), W = pic.f.w * scale, H = pic.f.h * scale, n = Math.max(pic.f.w, pic.f.h) / 54, small1 = make(pic.f.w / n, pic.f.h / n), mid = make(small1.width * 4, small1.height * 4);
      pen2d(mid).drawImage(pic.cv, ox, oy, W, H, 0, 0, mid.width, mid.height); pen2d(small1).drawImage(mid, 0, 0, small1.width, small1.height); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false; x.drawImage(small1, ox, oy, W, H); x.imageSmoothingEnabled = true; x.globalCompositeOperation = 'source-over';
    } else trace(x, i.pts, i.w);
    x.globalAlpha = 1; return;
  }
  put(x, S.multiply(local(i)));
  if (i.t === 'shape') { if (i.id2 === 'tape') x.globalAlpha = .8; else { x.lineJoin = 'round'; x.lineWidth = 7; x.strokeStyle = i.c === '#ffffff' ? '#1c1c22' : '#ffffff'; x.stroke(pathOf(i.id2)); } x.fillStyle = i.c; x.fill(pathOf(i.id2)); x.globalAlpha = 1; }
  else { x.imageSmoothingQuality = 'high'; const p = i.t === 'img' ? { cv: i.cv, w: extent(i)[0], h: extent(i)[1] } : pictureOf(i, i.k * scale); x.drawImage(p.cv, -p.w / 2, -p.h / 2, p.w, p.h); }
}
let spareC = null;
function paintItems(x, S, list, pic) {
  for (const i of list) {
    const alone = i.er.length || i.kind === 'mosaic';
    if (!alone) { x.save(); paintItem(x, S, i, pic); x.restore(); continue; }
    if (!spareC || spareC.width !== x.canvas.width || spareC.height !== x.canvas.height) spareC = make(x.canvas.width, x.canvas.height); const y = pen2d(spareC); y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, spareC.width, spareC.height); y.save(); paintItem(y, S, i, pic); y.restore();
    if (i.er.length) { y.save(); put(y, i.t === 'line' ? S : S.multiply(local(i))); y.globalCompositeOperation = 'destination-out'; y.strokeStyle = y.fillStyle = '#000'; for (const e of i.er) trace(y, e.pts, e.w); y.restore(); }
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(spareC, 0, 0); x.restore();
  }
}

// ---------- 畫面 ----------
const need = (n) => { level = Math.max(level, n); if (!raf) raf = requestAnimationFrame(paint); };
function fit() {      // 成品座標 → 畫布像素
  const c = $('#pview'), f = plan(ph.geo, ph.base, tool === 'crop'), d = c.width / Math.max(1, c.clientWidth), pad = (tool === 'crop' ? 26 : 14) * d, s = Math.min((c.width - pad * 2) / f.w, (c.height - pad * 2) / f.h) * view.k;
  return { f, s, d, S: new DOMMatrix().translate(c.width / 2 - f.w * s / 2 + view.x * d, c.height / 2 - f.h * s / 2 + view.y * d).scale(s) };
}
function paint() {
  raf = 0; const c = $('#pview'); if (!c || !ph) return; const lv = level; level = 0;
  const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr); if (!W || !H) return; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } if (!work || work.width !== W || work.height !== H) { work = make(W, H); level = 3; }
  const { f, s, S, d } = fit(), x = pen2d(c), deep = Math.max(lv, level); level = 0;
  try {
    if (deep >= 3) { const w = pen2d(work); w.setTransform(1, 0, 0, 1, 0, 0); w.clearRect(0, 0, W, H); w.imageSmoothingQuality = 'high'; put(w, S.multiply(f.m)); w.drawImage(ph.base, 0, 0); }
    if (deep >= 2) { prime(f, tool === 'crop' ? 'whole' : 'cut'); lens.draw(work, [-S.e / (f.w * s), -S.f / (f.h * s), W / (f.w * s), H / (f.h * s)], f, ph.fx, s); hist1(); }
  } catch (e) { console.error(e); $('#pwrap').innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
  if (before) { x.save(); put(x, S); x.beginPath(); x.rect(0, 0, f.w, f.h); x.clip(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(work, 0, 0); x.restore(); return; }
  if (!lens) return; x.drawImage(lens.canvas, 0, 0); const g = ph.geo.crop, off = tool === 'crop' ? turned(ph.geo, ph.base).map((v, i) => v * g[i]) : [0, 0], T = S.translate(...off), real = tool === 'crop' ? plan(ph.geo, ph.base) : f;
  x.save(); put(x, T); x.beginPath(); x.rect(0, 0, real.w, real.h); x.clip(); x.setTransform(1, 0, 0, 1, 0, 0); const list = live && live.item && live.item.kind !== 'erase' ? [...ph.items, live.item] : ph.items; paintItems(x, T, list, { cv: lens.canvas, f: real }); x.restore();
  if (live && live.heal) { x.save(); put(x, S); x.strokeStyle = x.fillStyle = '#f28db2'; x.globalAlpha = .55; trace(x, live.pts, brush.heal * live.unit); x.restore(); }
  if (tool === 'crop') cropLines(x, S, f, d); else if (sel && (tool === 'text' || tool === 'stick')) frameSel(x, S, d);
  if (hover && !live && ['heal', 'draw'].includes(tool) && !TOUCH) { const w = tool === 'heal' ? brush.heal : brush.w; x.beginPath(); x.arc(hover[0] * d, hover[1] * d, w * d / 2, 0, 7); x.lineWidth = 3 * d; x.strokeStyle = '#0008'; x.stroke(); x.lineWidth = 1.5 * d; x.strokeStyle = '#fff'; x.stroke(); }
}
function hist1() { if (!$('#curve') || !lens) return; clearTimeout(hist1.t); hist1.t = setTimeout(() => { if (!$('#hist') || !ph) return; histOf(sample(128, 72), lutNow); }, 120); }
function sample(w, h, fill) { const f = plan(ph.geo, ph.base), c = make(w, h), x = pen2d(c, true), k = Math.max(w / f.w, h / f.h), S = fill ? new DOMMatrix().translate((w - f.w * k) / 2, (h - f.h * k) / 2).scale(k) : new DOMMatrix().scale(w / f.w, h / f.h); x.imageSmoothingQuality = 'high'; put(x, S.multiply(f.m)); x.drawImage(ph.base, 0, 0); const im = x.getImageData(0, 0, w, h); return fill ? im : im.data; }
const GRIPS = [[0, 0], [.5, 0], [1, 0], [1, .5], [1, 1], [.5, 1], [0, 1], [0, .5]];
const cropBox = (S, f) => { const [x0, y0, x1, y1] = ph.geo.crop, a = at(S, [x0 * f.w, y0 * f.h]), b = at(S, [x1 * f.w, y1 * f.h]); return [a[0], a[1], b[0] - a[0], b[1] - a[1]]; };
function cropLines(x, S, f, d) {
  const [a, b, w, h] = cropBox(S, f), p = at(S, [0, 0]), q = at(S, [f.w, f.h]); x.fillStyle = '#0d0e12b8'; x.beginPath(); x.rect(p[0], p[1], q[0] - p[0], q[1] - p[1]); x.rect(a, b, w, h); x.fill('evenodd');
  x.strokeStyle = '#ffffff66'; x.lineWidth = d; x.beginPath(); for (const k of [1 / 3, 2 / 3]) { x.moveTo(a + w * k, b); x.lineTo(a + w * k, b + h); x.moveTo(a, b + h * k); x.lineTo(a + w, b + h * k); } x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 1.5 * d; x.strokeRect(a, b, w, h);
  x.fillStyle = '#5ce1e6'; for (const [u, v] of GRIPS) { x.beginPath(); x.arc(a + w * u, b + h * v, (u === .5 || v === .5 ? 5 : 7) * d, 0, 7); x.fill(); }
}
const corners = (i, S) => { const [w, h] = extent(i), m = S.multiply(local(i)); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(m, [a * w / 2, b * h / 2])); };
function frameSel(x, S, d) {
  const c = corners(sel, S); x.strokeStyle = '#fff'; x.lineWidth = 1.5 * d; x.shadowColor = '#000a'; x.shadowBlur = 3 * d; x.beginPath(); c.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.stroke(); x.shadowBlur = 0;
  for (const [p, bg, ink, g] of [[c[2], '#5ce1e6', '#0b1a1f', 'turn'], [c[0], '#f28db2', '#2a0f1c', 'x']]) { x.fillStyle = bg; x.beginPath(); x.arc(...p, 11 * d, 0, 7); x.fill(); x.strokeStyle = ink; x.lineWidth = 2 * d; x.beginPath(); const r = 4 * d; if (g === 'x') { x.moveTo(p[0] - r, p[1] - r); x.lineTo(p[0] + r, p[1] + r); x.moveTo(p[0] + r, p[1] - r); x.lineTo(p[0] - r, p[1] + r); } else { x.moveTo(p[0] - r, p[1] - r); x.lineTo(p[0] + r, p[1] + r); x.moveTo(p[0] + r, p[1] - r * .2); x.lineTo(p[0] + r, p[1] + r); x.lineTo(p[0] - r * .2, p[1] + r); x.moveTo(p[0] - r, p[1] + r * .2); x.lineTo(p[0] - r, p[1] - r); x.lineTo(p[0] + r * .2, p[1] - r); } x.stroke(); }
}

// ---------- 消除筆：在附近找最像的一塊補過來，再把邊緣的明暗接順 ----------
function heal(pts, r) {
  const b = ph.base, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), pad = r * 1.6 + 4, X = Math.floor(clip(Math.min(...xs) - pad, 0, b.width - 1)), Y = Math.floor(clip(Math.min(...ys) - pad, 0, b.height - 1)), X1 = Math.ceil(clip(Math.max(...xs) + pad, 1, b.width)), Y1 = Math.ceil(clip(Math.max(...ys) + pad, 1, b.height)); if (X1 <= X || Y1 <= Y) return;
  mark('', { x: X, y: Y, old: pen2d(b).getImageData(X, Y, X1 - X, Y1 - Y) });
  const parts = [[pts[0]]]; let run = 0; for (let i = 1; i < pts.length; i++) { run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); parts.at(-1).push(pts[i]); if (run > r * 5 && i < pts.length - 1) { parts.push([pts[i]]); run = 0; } }
  parts.forEach((p, i) => patchOne(b, p, r, parts.slice(i + 1).flat())); skin = skinFrame = null;
}
/* 補滿之後再把洞裡面磨到平順，邊緣才不會看出一圈 */
function level2(F, D, w, h) {
  const list = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (!D[(y * w + x) * 4 + 3]) list.push((y * w + x) * 4);
  for (let n = 0; n < 70; n++) for (const i of list) for (let c = i; c < i + 3; c++) F[c] += 1.75 * ((F[c - 4] + F[c + 4] + F[c - w * 4] + F[c + w * 4]) / 4 - F[c]); return F;
}
function patchOne(b, pts, r, later) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), bx = Math.min(...xs) - r, by = Math.min(...ys) - r, bw = Math.max(...xs) + r - bx, bh = Math.max(...ys) + r - by, reach = Math.max(bw, bh) * 1.5 + 30;
  const X = Math.max(0, Math.floor(bx - reach)), Y = Math.max(0, Math.floor(by - reach)), W = Math.min(b.width, Math.ceil(bx + bw + reach)) - X, H = Math.min(b.height, Math.ceil(by + bh + reach)) - Y; if (W < 3 || H < 3) return;
  const k = Math.min(1, 190 / Math.max(W, H)), lw = Math.max(2, Math.round(W * k)), lh = Math.max(2, Math.round(H * k)), low = make(lw, lh), lx = pen2d(low, true); lx.imageSmoothingQuality = 'high'; lx.drawImage(b, X, Y, W, H, 0, 0, lw, lh); const L = lx.getImageData(0, 0, lw, lh).data;
  const cover = (list, wide) => { const c = make(lw, lh), x = pen2d(c, true); x.setTransform(lw / W, 0, 0, lh / H, -X * lw / W, -Y * lh / H); x.strokeStyle = x.fillStyle = '#000'; if (list.length) trace(x, list, wide / k); return x.getImageData(0, 0, lw, lh).data; }, d0 = 2 * r * k;
  const hole = cover(pts, d0 + 2.5), wide = cover(pts, d0 + 2.5 + Math.max(5, d0 * .5)), rest = later.length ? cover(later, d0 + 2.5) : null, inside = [], ring = [], bad = new Uint8Array(lw * lh); let ax = lw, ay = lh, cx = 0, cy = 0;
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) { const i = y * lw + x, a = i * 4 + 3; if (hole[a] > 40) { inside.push(i); bad[i] = 1; } else if (rest && rest[a] > 40) bad[i] = 1; if (wide[a] > 40) { if (!bad[i]) ring.push(i); if (x < ax) ax = x; if (x > cx) cx = x; if (y < ay) ay = y; if (y > cy) cy = y; } }
  if (!inside.length || !ring.length) return; const thin = (l, n) => l.length <= n ? l : l.filter((_, i) => i % Math.ceil(l.length / n) === 0), R = thin(ring, 220), Q = thin(inside, 160);
  let mean = 0, var0 = 0; for (const i of R) { const v = lum(L[i * 4], L[i * 4 + 1], L[i * 4 + 2]); mean += v; var0 += v * v; } mean /= R.length; var0 = var0 / R.length - mean * mean;
  let best = Infinity, ox = 0, oy = 0;
  for (let dy = -ay; dy < lh - cy; dy++) for (let dx = -ax; dx < lw - cx; dx++) {
    const o = dy * lw + dx; if (Math.abs(dx) < 2 && Math.abs(dy) < 2) continue; let ok = true, s = 0, s2 = 0; for (const i of Q) if (bad[i + o]) { ok = false; break; } if (!ok) continue;
    let e0 = 0, e1 = 0, e2 = 0, t = 0; for (const i of R) { const p = i * 4, q = (i + o) * 4, a = L[p] - L[q], b1 = L[p + 1] - L[q + 1], c = L[p + 2] - L[q + 2]; e0 += a; e1 += b1; e2 += c; t += a * a + b1 * b1 + c * c; }
    let cost = (t - (e0 * e0 + e1 * e1 + e2 * e2) / R.length * 0.9) / R.length; if (cost >= best) continue;
    for (const i of Q) { const q = (i + o) * 4, v = lum(L[q], L[q + 1], L[q + 2]); s += v; s2 += v * v; } s /= Q.length; cost += Math.max(0, s2 / Q.length - s * s - var0 * 0.1) * 6 + Math.hypot(dx, dy) * 0.5; if (cost < best) { best = cost; ox = dx; oy = dy; }
  }
  const px = Math.max(0, Math.floor(bx - 4) - X), py = Math.max(0, Math.floor(by - 4) - Y), pw = Math.min(W, Math.ceil(bx + bw + 4) - X) - px, ph1 = Math.min(H, Math.ceil(by + bh + 4) - Y) - py; if (pw < 1 || ph1 < 1) return;
  let fx = Math.round(ox * W / lw), fy = Math.round(oy * H / lh); const found = best < Infinity; if (found) { fx = clip(fx, -X - px, b.width - X - px - pw); fy = clip(fy, -Y - py, b.height - Y - py - ph1); } else fx = fy = 0;
  // 兩邊的明暗差：外圈是已知的，洞裡面用由粗到細的方式補滿
  const moved = make(lw, lh), mx = pen2d(moved, true); mx.imageSmoothingQuality = 'high'; if (found) mx.drawImage(b, X + fx, Y + fy, W, H, 0, 0, lw, lh); const V = mx.getImageData(0, 0, lw, lh).data, D = new Float32Array(lw * lh * 4);
  for (let i = 0; i < lw * lh; i++) if (!bad[i] && (V[i * 4 + 3] > 250 || !found) && wide[i * 4 + 3] > 40) { for (let c = 0; c < 3; c++) D[i * 4 + c] = L[i * 4 + c] - (found ? V[i * 4 + c] : 0); D[i * 4 + 3] = 1; }
  const F = level2(pour(D, lw, lh), D, lw, lh), like = found ? clip((Math.sqrt(Math.max(0, var0)) - 25) / 35, 0, 1) * clip(1.4 - best / (var0 * 1.5 + 1), 0, 1) : 0;      // 附近有明顯圖案、又找得到很像的，才連圖案一起借；皮膚只借紋理
  if (found && like < 1) { for (let i = 0; i < lw * lh; i++) if (D[i * 4 + 3]) for (let c = 0; c < 3; c++) D[i * 4 + c] = V[i * 4 + c]; const G = level2(pour(D, lw, lh), D, lw, lh); for (let i = 0; i < F.length; i += 4) for (let c = 0; c < 3; c++) F[i + c] -= (1 - like) * (V[i + c] - G[i + c]); }
  const im = pen2d(b).getImageData(X + px, Y + py, pw, ph1), sr = pen2d(b).getImageData(X + px + fx, Y + py + fy, pw, ph1).data, kk = Math.min(1, 5 / r), mw = Math.max(2, Math.ceil(pw * kk)), mh = Math.max(2, Math.ceil(ph1 * kk)), mc = make(mw, mh), mcx = pen2d(mc); mcx.setTransform(mw / pw, 0, 0, mh / ph1, -(X + px) * mw / pw, -(Y + py) * mh / ph1); mcx.fillStyle = mcx.strokeStyle = '#000'; trace(mcx, pts, 2 * r);
  const al = make(pw, ph1), alx = pen2d(al, true); alx.imageSmoothingQuality = 'high'; alx.drawImage(mc, 0, 0, pw, ph1); const A = alx.getImageData(0, 0, pw, ph1).data, o = im.data;
  for (let y = 0; y < ph1; y++) for (let x = 0; x < pw; x++) {
    const i = (y * pw + x) * 4, a = A[i + 3] / 255; if (!a) continue; const u = clip((x + px + .5) * lw / W - .5, 0, lw - 1.001), v = clip((y + py + .5) * lh / H - .5, 0, lh - 1.001), iu = u | 0, iv = v | 0, du = u - iu, dv = v - iv, q = (iv * lw + iu) * 4, w4 = lw * 4;
    for (let c = 0; c < 3; c++) { const m = (F[q + c] * (1 - du) + F[q + 4 + c] * du) * (1 - dv) + (F[q + w4 + c] * (1 - du) + F[q + w4 + 4 + c] * du) * dv; o[i + c] = o[i + c] * (1 - a) + clip((found ? sr[i + c] : 0) + m, 0, 255) * a; }
  }
  pen2d(b).putImageData(im, X + px, Y + py);
}
function pour(D, w, h) {
  if (w < 2 && h < 2 || Math.max(w, h) < 2) { const o = new Float32Array(D); if (o[3]) for (let c = 0; c < 3; c++) o[c] /= o[3]; return o; }
  const W = Math.ceil(w / 2), H = Math.ceil(h / 2), S = new Float32Array(W * H * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = ((y >> 1) * W + (x >> 1)) * 4, a = D[i + 3]; if (a) { for (let c = 0; c < 3; c++) S[j + c] += D[i + c] * a; S[j + 3] += a; } }
  for (let j = 0; j < S.length; j += 4) if (S[j + 3]) { for (let c = 0; c < 3; c++) S[j + c] /= S[j + 3]; S[j + 3] = 1; }
  const U = pour(S, W, H), o = new Float32Array(D.length), get = (x, y, c) => U[(clip(y, 0, H - 1) * W + clip(x, 0, W - 1)) * 4 + c];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (D[i + 3]) { for (let c = 0; c < 3; c++) o[i + c] = D[i + c]; } else { const u = x / 2 - .25, v = y / 2 - .25, a = Math.floor(u), b = Math.floor(v), s = u - a, t = v - b; for (let c = 0; c < 3; c++) o[i + c] = (get(a, b, c) * (1 - s) + get(a + 1, b, c) * s) * (1 - t) + (get(a, b + 1, c) * (1 - s) + get(a + 1, b + 1, c) * s) * t; } o[i + 3] = 1; }
  return o;
}

// ---------- 手指和滑鼠 ----------
const fingers = new Map(); let two = null, move1 = null;
const spotOf = (e) => { const r = $('#pview').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const toFrame = (p) => { const { S, d } = fit(); return at(S.inverse(), [p[0] * d, p[1] * d]); };
const inQuad = (p, q) => { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (c > 0) s++; else if (c < 0) s--; } return Math.abs(s) === 4; };
function own(i) { const n = { ...i }; ph.items = ph.items.map((q) => q === i ? n : q); if (sel === i) sel = n; return n; }
function pick(i) { const was = sel; sel = i || null; if (Boolean(was) !== Boolean(sel) || was && sel && was.id !== sel.id) itemUi(); }
function down(e) {
  if (!ph || e.button > 0) return; const el = $('#pview'); el.setPointerCapture(e.pointerId); const p = spotOf(e); fingers.set(e.pointerId, p); hover = null;
  if (fingers.size === 2) { if (live && live.moved > 24) return; live = null; move1 = null; const [a, b] = [...fingers.values()]; two = { a, b, view: { ...view }, item: sel && (tool === 'text' || tool === 'stick') ? sel : null }; if (two.item) { mark('two' + Date.now()); two.item = own(sel); two.from = { ...two.item }; } need(1); return; }
  if (fingers.size > 2) return; const { S, d, f, s } = fit(), q = toFrame(p), unit = d / s;
  if (tool === 'crop') { const [a, b, w, h] = cropBox(S, f).map((v) => v / d); let g = GRIPS.findIndex(([u, v]) => Math.hypot(a + w * u - p[0], b + h * v - p[1]) < (TOUCH ? 26 : 14)); if (g < 0 && p[0] > a && p[0] < a + w && p[1] > b && p[1] < b + h) g = 8; if (g >= 0) { mark('crop' + Date.now()); live = { crop: ph.geo.crop, g, p: [q[0] / f.w, q[1] / f.h], was: ph.geo, items: ph.items, moved: 0 }; } return; }
  if (tool === 'heal') { live = { heal: true, pts: [q], unit, moved: 0, p }; need(1); return; }
  if (tool === 'draw') {
    if (brush.kind === 'erase') { mark('erase' + Date.now()); live = { er: true, w: brush.w * unit, pts: [q], moved: 0, p, was: ph.items }; ph.items = ph.items.map((i) => ({ ...i, er: [...i.er, { w: i.t === 'line' ? live.w : live.w / i.k, pts: [i.t === 'line' ? q : at(local(i).inverse(), q)] }] })); }
    else live = { item: { t: 'line', id: uid(), kind: brush.kind, c: brush.c, w: brush.w * unit, pts: [q], er: [] }, moved: 0, p }; need(1); return;
  }
  if (tool === 'text' || tool === 'stick') {
    const P1 = [p[0] * d, p[1] * d], c = sel && corners(sel, S), hit = (TOUCH ? 24 : 16) * d;
    if (c && Math.hypot(c[0][0] - P1[0], c[0][1] - P1[1]) < hit) { act.pdel(); return; }
    if (c && Math.hypot(c[2][0] - P1[0], c[2][1] - P1[1]) < hit) { mark('turn' + Date.now()); const i = own(sel); move1 = { turn: i, r: Math.hypot(q[0] - i.x, q[1] - i.y), a: Math.atan2(q[1] - i.y, q[0] - i.x), k0: i.k, a0: i.a }; return; }
    const i = [...ph.items].reverse().find((v) => v.t !== 'line' && inQuad(P1, corners(v, S))); if (i) { const to = i.t === 'text' ? 'text' : 'stick'; pick(i); if (to !== tool) setTool(to, true); move1 = { item: i, q, x: i.x, y: i.y, fresh: true }; need(1); return; } if (sel) { pick(null); need(1); }
  }
  move1 = { pan: p, x: view.x, y: view.y };
}
function motionOf(e) {
  const p = spotOf(e); if (!fingers.has(e.pointerId)) { if (e.pointerType === 'mouse') { hover = p; if (['heal', 'draw'].includes(tool)) need(1); $('#pview').style.cursor = cursorAt(p); } return; } const last = fingers.get(e.pointerId); fingers.set(e.pointerId, p);
  if (two && fingers.size === 2) {
    const [a, b] = [...fingers.values()], l0 = Math.hypot(two.a[0] - two.b[0], two.a[1] - two.b[1]) || 1, z = Math.hypot(a[0] - b[0], a[1] - b[1]) / l0, m0 = [(two.a[0] + two.b[0]) / 2, (two.a[1] + two.b[1]) / 2], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (two.item) { const { s, d } = fit(), i = two.item; i.k = clip(two.from.k * z, .001, 1e5); i.a = two.from.a + Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(two.b[1] - two.a[1], two.b[0] - two.a[0]); i.x = two.from.x + (m[0] - m0[0]) * d / s; i.y = two.from.y + (m[1] - m0[1]) * d / s; need(1); return; }
    zoomTo(two.view, clip(two.view.k * z, 1, 12), m0, m); return;
  }
  if (live) { live.moved += Math.hypot(p[0] - last[0], p[1] - last[1]); const list = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const v of list.length ? list : [e]) stroke(toFrame(spotOf(v))); need(live && live.crop ? 1 : 1); return; }
  if (!move1) return; const q = toFrame(p);
  if (move1.pan) { if (view.k > 1) { view = { ...view, x: move1.x + p[0] - move1.pan[0], y: move1.y + p[1] - move1.pan[1] }; tame(); need(3); } return; }
  if (move1.item) { if (move1.fresh) { if (Math.hypot(q[0] - move1.q[0], q[1] - move1.q[1]) * fit().s / fit().d < 4) return; mark('drag' + Date.now()); move1.item = own(move1.item); move1.fresh = false; } const f = plan(ph.geo, ph.base), snap = (v, c, l) => Math.abs(v - c) < l * .012 ? c : v; move1.item.x = snap(move1.x + q[0] - move1.q[0], f.w / 2, f.w); move1.item.y = snap(move1.y + q[1] - move1.q[1], f.h / 2, f.h); need(1); }
  if (move1.turn) { const i = move1.turn; i.k = clip(move1.k0 * Math.hypot(q[0] - i.x, q[1] - i.y) / Math.max(1e-6, move1.r), .001, 1e5); let a = move1.a0 + Math.atan2(q[1] - i.y, q[0] - i.x) - move1.a; const near = Math.round(a / (Math.PI / 4)) * Math.PI / 4; if (Math.abs(a - near) < .05) a = near; i.a = a; need(1); }
}
function stroke(q) {
  if (live.crop) { dragCrop(q); return; } const pts = live.item ? live.item.pts : live.pts, l = pts.at(-1); if (Math.hypot(q[0] - l[0], q[1] - l[1]) < .5 * (live.unit || 1)) return; pts.push(q);
  if (live.er) for (const i of ph.items) i.er.at(-1).pts.push(i.t === 'line' ? q : at(local(i).inverse(), q));
}
function up(e) {
  if (!fingers.delete(e.pointerId)) return; if (two) { if (!fingers.size) two = null; return; } const l = live; live = null; move1 = null; if (!l) return;
  if (e.type === 'pointercancel') { if (l.er) ph.items = l.was; need(1); return; }
  if (l.crop) { const a = plan(l.was, ph.base), b = plan(ph.geo, ph.base); ph.items = carry(l.items, b.m.multiply(a.m.inverse())); need(1); return; }
  if (l.item) { mark('line' + Date.now()); ph.items = [...ph.items, l.item]; }
  if (l.er) { const S1 = l.pts, far = (i) => { const p = i.er.at(-1); if (i.t === 'line') return !p.pts.some((a) => i.pts.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < p.w / 2 + i.w * 1.5 + 4)); const [w, h] = extent(i); return !p.pts.some((a) => Math.abs(a[0]) < w / 2 + p.w && Math.abs(a[1]) < h / 2 + p.w); }; ph.items = ph.items.map((i) => far(i) ? { ...i, er: i.er.slice(0, -1) } : i); if (S1.length && !ph.items.length) say('橡皮擦是擦筆跡、文字和貼圖用的。要擦掉照片裡的東西，請用「消除」。'); }
  if (l.heal) { const m = plan(ph.geo, ph.base).m, k = Math.hypot(m.a, m.b), inv = m.inverse(); try { heal(l.pts.map((p) => at(inv, p)), brush.heal * l.unit / 2 / k); } catch (x) { oops(x); } need(3); return; }
  need(1);
}
function cursorAt(p) { if (['heal', 'draw'].includes(tool)) return 'none'; const { S, d, f } = fit(), P1 = [p[0] * d, p[1] * d]; if (tool === 'crop') { const [a, b, w, h] = cropBox(S, f).map((v) => v / d), g = GRIPS.findIndex(([u, v]) => Math.hypot(a + w * u - p[0], b + h * v - p[1]) < 14); return g >= 0 ? ['nwse', 'ns', 'nesw', 'ew'][g % 4] + '-resize' : p[0] > a && p[0] < a + w && p[1] > b && p[1] < b + h ? 'move' : 'default'; } if ((tool === 'text' || tool === 'stick') && ph.items.some((i) => i.t !== 'line' && inQuad(P1, corners(i, S)))) return 'move'; return view.k > 1 ? 'grab' : 'default'; }
function tame() { const c = $('#pview'), f = plan(ph.geo, ph.base, tool === 'crop'), s = fit().s / fit().d, mx = Math.max(0, (f.w * s - c.clientWidth) / 2 + 40), my = Math.max(0, (f.h * s - c.clientHeight) / 2 + 40); view.x = clip(view.x, -mx, mx); view.y = clip(view.y, -my, my); if (view.k <= 1.001) view = { k: 1, x: 0, y: 0 }; bars(); }
function zoomTo(from, k, p0, p) { const c = $('#pview'), cx = c.clientWidth / 2, cy = c.clientHeight / 2, r = k / from.k; view = { k, x: p[0] - cx - (p0[0] - cx - from.x) * r, y: p[1] - cy - (p0[1] - cy - from.y) * r }; tame(); need(3); }
const lock = () => { if (ratio === 'free') return 0; const [W, H] = turned(ph.geo, ph.base); return ratio === 'orig' ? W / H : Number(ratio); };
function dragCrop(q) {
  const f = plan(ph.geo, ph.base, true), [x0, y0, x1, y1] = live.crop, dx = q[0] / f.w - live.p[0], dy = q[1] / f.h - live.p[1], g = live.g, L = lock(), min = [40 / f.w, 40 / f.h].map((v) => Math.min(.9, Math.max(v, .03))); let c = [x0, y0, x1, y1];
  if (g === 8) { const mx = clip(dx, -x0, 1 - x1), my = clip(dy, -y0, 1 - y1); c = [x0 + mx, y0 + my, x1 + mx, y1 + my]; }
  else {
    const [u, v] = GRIPS[g]; if (u === 0) c[0] = clip(x0 + dx, 0, x1 - min[0]); if (u === 1) c[2] = clip(x1 + dx, x0 + min[0], 1); if (v === 0) c[1] = clip(y0 + dy, 0, y1 - min[1]); if (v === 1) c[3] = clip(y1 + dy, y0 + min[1], 1);
    if (L) { const R = L * f.h / f.w; let w = c[2] - c[0], h = c[3] - c[1]; if (u === .5) w = h * R; else if (v === .5) h = w / R; else if (w / h > R) h = w / R; else w = h * R; const ax = u === 0 ? c[2] : u === 1 ? c[0] : (x0 + x1) / 2, ay = v === 0 ? c[3] : v === 1 ? c[1] : (y0 + y1) / 2, rw = u === .5 ? 2 * Math.min(ax, 1 - ax) : u === 0 ? ax : 1 - ax, rh = v === .5 ? 2 * Math.min(ay, 1 - ay) : v === 0 ? ay : 1 - ay, z = Math.min(1, rw / w, rh / h); w *= z; h *= z; const px = u === .5 ? ax - w / 2 : u === 0 ? ax - w : ax, py = v === .5 ? ay - h / 2 : v === 0 ? ay - h : ay; c = [px, py, px + w, py + h]; }
  }
  ph.geo = { ...ph.geo, crop: c }; const a = plan(live.was, ph.base), b = plan(ph.geo, ph.base); ph.items = carry(live.items, b.m.multiply(a.m.inverse())); skinFrame = null;
}
function setRatio(v) {
  ratio = v; const L = lock(); if (L) { const [W, H] = turned(ph.geo, ph.base), [x0, y0, x1, y1] = ph.geo.crop, R = L * H / W, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let w = 1, h = 1 / R; if (h > 1) { h = 1; w = R; } mark('ratio'); const px = clip(cx - w / 2, 0, 1 - w), py = clip(cy - h / 2, 0, 1 - h); setGeo({ ...ph.geo, crop: [px, py, px + w, py + h] }); } need(3); panelUi();
}

// ---------- 介面 ----------
let ids = 1; const uid = () => 'i' + ids++;
const PI = { undo: svg('<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6"/>'), redo: svg('<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 0 0-6 6"/>'), eye: svg('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>'), fit: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  crop: svg('<path d="M7 2v15h15M2 7h15v15"/>'), look: svg('<circle cx="12" cy="8.500" r="5.500"/><circle cx="8" cy="15" r="5.500"/><circle cx="16" cy="15" r="5.500"/>'), tune: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'), skin: svg('<circle cx="12" cy="12" r="9"/><path d="M8.500 14.500c1.800 2.200 5.200 2.200 7 0M9 9.500h.01M15 9.500h.01"/>'), heal: svg('<rect x="2.500" y="8" width="19" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M12 10.500v3M10.500 12h3"/>'), draw: svg('<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13.500 6.500l4 4"/>'), text: svg('<path d="M5 7V4.500h14V7M12 4.500v15M9 19.500h6"/>'), stick: svg('<path d="M20 13V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7z"/><path d="M13 20v-5a2 2 0 0 1 2-2h5"/>'),
  l: svg('<path d="M4 9a8.500 8.500 0 1 1-.5 5"/><path d="M4 4v5h5"/>'), r: svg('<path d="M20 9a8.500 8.500 0 1 0 .5 5"/><path d="M20 4v5h-5"/>'), h: svg('<path d="M12 3v18M8 7l-5 10h5zM16 7l5 10h-5z"/>'), v: svg('<path d="M3 12h18M7 8L17 3v5zM7 16l10 5v-5z"/>') };
const slider = (k, t, min, max, extra = '') => `<label class="sl"><span>${t}</span><input type="range" min="${min}" max="${max}" ${extra} data-p="${k}"><strong></strong></label>`;
const colors = (now1, name) => `<div class="inks" role="group" aria-label="顏色">${INK.map((c) => `<button data-do="${name}" data-v="${c}" class="${c === now1 ? 'on' : ''}" style="--c:${c}" aria-label="顏色 ${c}"></button>`).join('')}<label class="any" title="自選顏色" style="--c:${now1}"><input type="color" value="${now1}" data-ink="${name}" aria-label="自選顏色"></label></div>`;
const PANEL = {
  crop: () => `<div class="chips wrapped">${CROPS.map(([v, t]) => `<button data-do="pratio" data-v="${v}">${t}</button>`).join('')}</div><div class="grid4">${[['l', '左轉'], ['r', '右轉'], ['h', '左右翻'], ['v', '上下翻']].map(([k, t]) => `<button class="b col" data-do="pturn" data-v="${k}">${PI[k]}<span>${t}</span></button>`).join('')}</div>${slider('ang', '拉直', -30, 30, 'step="0.5"')}<button class="b" data-do="pcropreset">恢復整張</button>`,
  look: () => lookBox(),
  tune: () => `<div class="seg">${[['a', '基本'], ['c', '曲線']].map(([v, t]) => `<button data-do="ptune" data-v="${v}" class="${tuneTab === v ? 'on' : ''}">${t}</button>`).join('')}</div>${tuneTab === 'c' ? curveBox() : `<button class="b wide" data-do="pauto">自動校正</button>${tuneBox()}${slider('sharp', '銳利', 0, 100)}${slider('vig', '暗角', 0, 100)}${slider('grain', '顆粒', 0, 100)}`}`,
  skin: () => `<div class="row two"><button class="b" data-do="pskin" data-v="0,0">原本</button><button class="b" data-do="pskin" data-v="45,20">自然</button><button class="b" data-do="pskin" data-v="85,45">明顯</button></div>${slider('smooth', '柔膚', 0, 100)}${slider('bright', '亮膚', 0, 100)}<p class="soft">只處理膚色的範圍，眼睛、頭髮和背景會保留。單顆痘痘用「消除」點一下比較乾淨。</p>`,
  heal: () => `${slider('heal', '筆刷', 8, 90)}<p class="soft">${TOUCH ? '先用兩指把照片放大，再' : '滾輪可以放大照片。'}點一下痘痘或斑點，雜物用塗的，放開就會補好。筆刷比要擦的東西大一點點，效果最好。</p>`,
  draw: () => `<div class="chips wrapped">${PENS.map(([v, t]) => `<button data-do="ppen" data-v="${v}" class="${brush.kind === v ? 'on' : ''}">${t}</button>`).join('')}</div>${slider('w', '粗細', 4, 90)}${['mosaic', 'erase'].includes(brush.kind) ? `<p class="soft">${brush.kind === 'erase' ? '擦掉自己畫的筆跡、文字和貼圖，照片不會被擦到。' : '蓋住臉、車牌或個資。輸出後蓋住的內容不能還原。'}</p>` : colors(brush.c, 'pink')}`,
  text: () => `${sel && sel.t === 'text' ? `<textarea id="ptext" rows="2" maxlength="60" aria-label="文字內容">${esc(sel.text)}</textarea>${ops()}<div class="row"><button class="b" data-do="ptall">直排</button><label class="sl hue"><span>換色</span><input type="range" min="-180" max="180" data-p="hue"><strong></strong></label></div>` : '<button class="b main wide" data-do="paddtext">加一段文字</button>'}<div class="kinds" id="pstyles">${CARDS.map((s) => `<button data-do="pstyle" data-v="${s.id}" class="${sel && sel.style === s.id ? 'on' : ''}"><canvas width="200" height="100"></canvas><span>${s.name}</span></button>`).join('')}</div>`,
  stick: () => `${sel && sel.t !== 'text' ? ops() + (sel.t === 'shape' ? colors(sel.c, 'pcolor') : '') : ''}<div class="seg">${[['emoji', '表情'], ['shape', '圖案'], ['img', '我的圖片']].map(([v, t]) => `<button data-do="psticktab" data-v="${v}" class="${stickTab === v ? 'on' : ''}">${t}</button>`).join('')}</div>${stickTab === 'emoji' ? `<div class="emojis">${EMOJI.map((e) => `<button data-do="padd" data-v="${e}">${e}</button>`).join('')}</div>` : stickTab === 'shape' ? `<div class="shapes">${Object.entries(SHAPE).map(([k, s]) => `<button data-do="paddshape" data-v="${k}" aria-label="${s[0]}" title="${s[0]}"><svg viewBox="-56 -56 112 112"><path d="${s[1]}" fill="${s[2]}"/></svg></button>`).join('')}</div>` : '<button class="b main wide" data-do="paddimg">選一張圖片貼上去</button><p class="soft">去背的 PNG 會保留透明的部分。</p>'}`
};
const ops = () => `<div class="grid4"><button class="b" data-do="pcopy">複製</button><button class="b" data-do="pfront">移到最上</button><button class="b" data-do="pback">移到最下</button><button class="b no" data-do="pdel">刪除</button></div>`;
let tuneTab = 'a';
window.photoOpen = () => Boolean(ph || cg);
window.photoWho = () => ph || cg ? `<b>${esc(ph ? ph.name : '拼圖')}</b><button class="link" data-do="pclose">換照片</button>` : '<b>照片編輯</b>';
window.photoActs = () => { if (!ph && !cg) return ''; const cont = cg ? '<button class="b" data-do="pcontinue">繼續修圖</button>' : ''; return cont + (window.PHONE ? '<button class="b main" data-do="pout" data-v="jpeg">輸出</button>' : menu('輸出', [['data-do="pout" data-v="jpeg"', 'JPG', '檔案小，適合傳照片和上傳'], ['data-do="pout" data-v="png"', 'PNG', '畫質不壓縮，檔案比較大']])); };
window.photoView = () => cg ? joinView() : !ph ? `<main class="page"><div id="drop"><svg class="wave" viewBox="0 0 300 96" aria-hidden="true"><g transform="translate(150 50)"><rect x="-86" y="-34" width="84" height="66" rx="8" fill="#38426a" transform="rotate(-8)"/><rect x="4" y="-36" width="84" height="66" rx="8" fill="#f28db2" transform="rotate(7)"/><rect x="-46" y="-40" width="92" height="74" rx="9" fill="#5ce1e6"/><path d="M-40 22L-14-6L6 12L18 2L40 24V26A3 3 0 0 1 37 28H-37A3 3 0 0 1-40 25Z" fill="#141826"/><circle cx="20" cy="-20" r="8" fill="#141826"/></g></svg><h1>${window.PHONE ? '選一張照片開始' : '把照片拖進來'}</h1><div class="row picks"><button class="b main big" data-do="popen">修一張照片</button><button class="b big" data-do="pjoin">多張拼圖</button></div><p class="soft">照片只在${TOUCH ? '這支手機' : '這台電腦'}裡處理，不會上傳，原始照片也不會被改到。</p>${window.DEMO1 ? '<button class="link" data-do="pdemo" style="align-self:auto">先用範例照片試</button>' : ''}</div></main>`
  : `<main class="ped"><section class="pstage"><div id="pwrap"><canvas id="pview" aria-label="照片編輯畫面"></canvas></div><div class="pbar"><button class="icon" data-do="pundo" id="pundo" aria-label="復原" title="復原">${PI.undo}</button><button class="icon" data-do="predo" id="predo" aria-label="重做" title="重做">${PI.redo}</button><span></span><button class="b" data-do="pfit" id="pfit">${PI.fit}<span id="pzoom"></span></button><button class="b" id="pcmp" aria-label="按住看原圖">${PI.eye}按住看原圖</button></div></section>
<nav class="ptools" aria-label="照片工具">${TOOLS.map(([k, t]) => `<button data-do="ptool" data-v="${k}">${PI[k]}<span>${t}</span></button>`).join('')}</nav><aside class="ppanel" id="ppanel"></aside></main>`;
function bars() { if (!$('#pundo')) return; $('#pundo').disabled = !past.length; $('#predo').disabled = !next.length; $('#pzoom').textContent = Math.round(view.k * 100) + '%'; $('#pfit').disabled = view.k <= 1; }
function setTool(t, keep) { const c = tool === 'crop' !== (t === 'crop'); tool = t; if (!keep && sel && (t === 'text' ? sel.t !== 'text' : t === 'stick' ? sel.t === 'text' : true)) sel = null; if (c) { view = { k: 1, x: 0, y: 0 }; if (lens) lens.tag = lens.tag === 'none' ? 'none' : ''; } drawPanel(); need(3); }
function drawPanel() {
  const el = $('#ppanel'); if (!el) return; el.className = 'ppanel t-' + tool; el.innerHTML = PANEL[tool](); el.scrollTop = 0; $$('.ptools button').forEach((b) => { b.classList.toggle('on', b.dataset.v === tool); if (b.dataset.v === tool && b.scrollIntoView && b.parentNode.scrollWidth > b.parentNode.clientWidth) b.parentNode.scrollLeft = b.offsetLeft - b.parentNode.clientWidth / 2 + b.offsetWidth / 2; });
  if (tool === 'look') { thumbSrc = sample(144, 81, true); drawLooks(); } if (tool === 'text') styleThumbs(); panelUi(); bars(); if (tuneTab === 'c') hist1();
}
const itemUi = () => { if (tool === 'text' || tool === 'stick') { const y = $('#ppanel') ? $('#ppanel').scrollTop : 0; drawPanel(); if ($('#ppanel') && y) $('#ppanel').scrollTop = y; } };
function panelUi() {
  if (!$('#ppanel')) return; const get = { ang: () => ph.geo.ang, heal: () => brush.heal, w: () => brush.w, hue: () => sel && sel.hue || 0 };
  $$('#ppanel [data-p]').forEach((i) => { const k = i.dataset.p, v = get[k] ? get[k]() : ph.fx[k]; i.value = v; i.nextElementSibling.textContent = v + (k === 'ang' ? '°' : ''); }); $$('[data-do=pratio]').forEach((b) => b.classList.toggle('on', b.dataset.v === ratio)); const ta = $('#ptall'); if (ta) ta.classList.toggle('on', sel.tall); drawColor();
}
let styleRun = 0;
function styleThumbs() { const run = ++styleRun, list = $$('#pstyles button'), text = sel ? [...sel.text.replace(/[\n*]/g, '')].slice(0, 3).join('') || '文字' : '文字'; const go = () => { if (run !== styleRun) return; const end = performance.now() + 10; while (list.length && performance.now() < end) { const b = list.shift(), s = CARDS.find((v) => v.id === b.dataset.v), x = pen2d($('canvas', b)); x.fillStyle = s.bg; x.fillRect(0, 0, 200, 100); drawFrame(x, { ...CARD0, text, style: s.id, size: 56 }, null); } if (list.length) requestAnimationFrame(go); }; cardFonts().then(() => { if (pictureOf.fonts !== 1) { pictureOf.fonts = 1; need(1); } go(); }).catch(oops); }
window.startPhoto = () => {
  if (cg) { startJoin(); return; } if (!ph) { colHost = null; return; } col = ph.col; dot = -1; P1null();
  colHost = (key, part) => { mark(key); col = ph.col = { ...ph.col, ...part }; need(2); drawColor(); };
  const c = $('#pview'); c.onpointerdown = down; c.onpointermove = motionOf; c.onpointerup = c.onpointercancel = up; c.onpointerleave = () => { hover = null; need(1); }; c.addEventListener('wheel', (e) => { e.preventDefault(); const p = spotOf(e); zoomTo(view, clip(view.k * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0018)), 1, 12), p, p); }, { passive: false });
  const eye = $('#pcmp'), hold = (v) => () => { before = v; need(1); }; eye.onpointerdown = (e) => { eye.setPointerCapture(e.pointerId); hold(true)(); }; eye.onpointerup = eye.onpointercancel = hold(false); eye.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') hold(true)(); }; eye.onkeyup = eye.onblur = hold(false); eye.oncontextmenu = (e) => e.preventDefault();
  if (startPhoto.ro) startPhoto.ro.disconnect(); startPhoto.ro = new ResizeObserver(() => need(3)); startPhoto.ro.observe(c); drawPanel(); need(3); needCube(ph.col.look).then(() => need(2)).catch(oops);
};
const P1null = () => { fingers.clear(); live = two = move1 = null; };

// ---------- 開照片 ----------
async function decode(file) {
  const read = (blob) => new Promise((ok, no) => { const u = URL.createObjectURL(blob), i = new Image(); i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(u), 20000); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('這張照片打不開，請用 JPG、PNG 或 HEIC。')); }; i.src = u; });
  try { return await read(file); } catch (e) {
    if (window.PHONE || window.DEMO1) throw e; const r = await fetch('/api/photo/open', { method: 'POST', headers: { 'X-App': '1' }, body: file }); if (!r.ok) throw new Error((await r.json()).error); return read(await r.blob());
  }
}
async function toCanvas(file, most) { const i = await decode(file), w = i.naturalWidth, h = i.naturalHeight; if (!w) throw new Error('這張照片打不開，請用 JPG、PNG 或 HEIC。'); const k = Math.min(1, Math.sqrt(most / (w * h)), 12000 / Math.max(w, h)), c = make(Math.floor(w * k), Math.floor(h * k)), x = pen2d(c); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); c.small = k < 1; return c; }
function open(base, name) { ph = { name, base, geo: GEO, col: FRESH, fx: FX, items: [] }; past = []; next = []; lastKey = ''; edited = false; skin = skinFrame = null; view = { k: 1, x: 0, y: 0 }; sel = null; ratio = 'free'; tool = 'look'; if (lens) lens.tag = ''; cg = null; render(); }
async function openOne(file) { say('正在打開照片⋯⋯', true); try { const flat = await toCanvas(file, MAX), small1 = flat.small; { const x = pen2d(flat); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, flat.width, flat.height); x.globalCompositeOperation = 'source-over'; } open(flat, file.name || '照片'); say(small1 ? `照片很大，已縮到 ${flat.width} × ${flat.height} 來編輯。` : ''); } catch (e) { say(''); throw e; } }
const choose1 = (what, many) => { const i = $('#pick'); i.accept = 'image/*,.heic,.heif'; i.multiple = Boolean(many); i.dataset.for = what; i.value = ''; i.click(); };
window.photoDrop = async (files) => { const f = files.filter((v) => /^image\//.test(v.type) || /\.(heic|heif)$/i.test(v.name)); if (!f.length) { say('請放照片檔，例如 JPG、PNG 或 HEIC。'); return; } if (cg) await joinAdd(f); else if (ph) say('要換照片的話，請先按上面的「換照片」。'); else if (f.length > 1) await joinStart(f); else await openOne(f[0]); };
addEventListener('beforeunload', (e) => { if (edited) { e.preventDefault(); e.returnValue = ''; } });

// ---------- 輸出 ----------
const pause = () => new Promise((ok) => setTimeout(ok, 0));
async function finish() {
  const f = plan(ph.geo, ph.base), k = Math.min(1, Math.sqrt(MAX / (f.w * f.h))), W = Math.max(1, Math.floor(f.w * k)), H = Math.max(1, Math.floor(f.h * k)), out1 = make(W, H), x = pen2d(out1), S = new DOMMatrix().scale(W / f.w, H / f.h), tile = 2048, edge = 12; if (!x) throw new Error('照片太大，記憶體不夠。請先裁小一點再輸出。');
  await needCube(ph.col.look); if (ph.items.some((i) => i.t === 'text')) await cardFonts(); if (lens && lens.tag === 'whole') lens.tag = ''; const t = make(Math.min(W, tile + edge * 2), Math.min(H, tile + edge * 2)), tx = pen2d(t);
  for (let y = 0; y < H; y += tile) for (let a = 0; a < W; a += tile) {
    const ox = clip(a - edge, 0, Math.max(0, W - t.width)), oy = clip(y - edge, 0, Math.max(0, H - t.height)); prime(f, 'cut'); tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, t.width, t.height); tx.imageSmoothingQuality = 'high'; put(tx, new DOMMatrix().translate(-ox, -oy).multiply(S).multiply(f.m)); tx.drawImage(ph.base, 0, 0);
    const g = lens.draw(t, [ox / W, oy / H, t.width / W, t.height / H], f, ph.fx, k), w = Math.min(tile, W - a), h = Math.min(tile, H - y); x.drawImage(g, a - ox, y - oy, w, h, a, y, w, h); await pause();
  }
  if (ph.items.length) { const pic = ph.items.some((i) => i.kind === 'mosaic') ? make(W, H) : null; if (pic) pen2d(pic).drawImage(out1, 0, 0); paintItems(x, S, ph.items, { cv: pic, f }); if (pic) pic.width = pic.height = 1; } spareC = null; t.width = t.height = 1; need(3); return out1;
}
const toFile = (c, kind) => new Promise((ok, no) => c.toBlob((b) => b ? ok(b) : no(new Error('照片太大，輸出失敗。請先裁小一點。')), 'image/' + kind, .94));
async function deliver(c, name, kind, join1) {
  const blob = await toFile(c, kind), stem = name.replace(/\.\w+$/, '') || '照片'; c.width = c.height = 1;
  if (window.PHONE || window.DEMO1) { say(''); keepOnPhone(blob, stem + (join1 ? '' : '_修圖') + (kind === 'png' ? '.png' : '.jpg')); return; }
  const r = await fetch(`/api/photo/save?name=${encodeURIComponent(stem)}${join1 ? '&kind=join' : ''}`, { method: 'POST', headers: { 'X-App': '1' }, body: blob }), j = await r.json(); if (!r.ok) throw new Error(j.error); saved(j.name);
}
/* 網頁不能自己寫進相簿，要由使用者在分享選單按「儲存影像」。分享選單必須在按下按鈕的當下叫出來，所以先算好圖再顯示按鈕。 */
window.keepOnPhone = (blob, name) => {
  const el = $('#sheet'), u = URL.createObjectURL(blob), file = new File([blob], name, { type: blob.type }), can = Boolean(navigator.canShare && navigator.canShare({ files: [file] }));
  const film = /^video/.test(blob.type), it = film ? '影片' : '照片';
  el.innerHTML = `<div class="card1"><h2>做好了</h2>${film ? `<video src="${u}" controls playsinline></video>` : `<img src="${u}" alt="輸出的照片">`}<p class="soft">${film ? (TOUCH ? (can ? '按下面的按鈕，再選「儲存影片」。' : '按「下載影片」，存到「檔案」之後，再用分享選「儲存影片」。') : '按下面的按鈕把影片存下來。') : TOUCH ? (can ? '按下面的按鈕，再選「儲存影像」。也可以長按照片，選「加入照片」。' : '長按上面的照片，選「加入照片」或「儲存影像」。') : '按下面的按鈕把照片存下來。'}</p><div class="row two"><button class="b" id="shut">回去編輯</button>${TOUCH && !can && !film ? '' : `<button class="b main" id="keep">${TOUCH && can ? '存到相簿' : '下載' + it}</button>`}</div></div>`; el.hidden = false; edited = false;
  const shut = () => { el.hidden = true; el.innerHTML = ''; URL.revokeObjectURL(u); }; $('#shut').onclick = shut; el.onclick = (e) => { if (e.target === el) shut(); };
  if ($('#keep')) { $('#keep').onclick = async () => { try { if (TOUCH && can) await navigator.share({ files: [file] }); else { const a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); } } catch (e) { if (e.name !== 'AbortError') $('p', el).textContent = film ? '分享選單打不開，請再按一次。' : '分享選單打不開。請長按上面的照片，選「加入照片」。'; } }; $('#keep').focus(); }
};

// ---------- 拼圖 ----------
let cg = null, cgDrag = null, cgRaf = 0; const cgFing = new Map();
const PLANS = { 2: ['c1,1', 'r1,1', 'c1,1/2,1', 'r1,1/2,1'], 3: ['c1,2/3,2', 'r1,2/3,2', 'c1,1,1', 'r1,1,1', 'c2,1/2,3', 'r2,1/2,3'], 4: ['r2,2', 'c1,3/2,1', 'r1,3/2,1', 'r1,1,1,1', 'c1,2,1'], 5: ['r2,3', 'c1,2,2/2,1,1', 'r3,2', 'c2,3', 'r1,2,2'], 6: ['r3,3', 'r2,2,2', 'c1,2,3/3,2,1.5', 'r1,2,3', 'c2,4'], 7: ['r2,3,2', 'r1,3,3', 'c2,3,2', 'r3,1,3'], 8: ['r3,2,3', 'r4,4', 'r2,2,2,2', 'c2,3,3'], 9: ['r3,3,3', 'c2,3,4', 'r2,3,4', 'r4,1,4'] };
function cells(spec) { const [n, w] = spec.slice(1).split('/'), N1 = n.split(',').map(Number), w1 = w ? w.split(',').map(Number) : N1.map(() => 1), T = w1.reduce((a, b) => a + b, 0), out1 = []; let p = 0; N1.forEach((c, i) => { const s = w1[i] / T; for (let j = 0; j < c; j++) out1.push(spec[0] === 'r' ? [j / c, p, 1 / c, s] : [p, j / c, s, 1 / c]); p += s; }); return out1; }
const joinSize = (long) => { const r = Number(cg.ratio); return r >= 1 ? [long, Math.round(long / r)] : [Math.round(long * r), long]; };
const boxes = (W, H) => { const g = cg.gap / 1000 * Math.max(W, H) * 1.2; return cells(cg.plan).map(([x, y, w, h]) => [g / 2 + x * (W - g) + g / 2, g / 2 + y * (H - g) + g / 2, w * (W - g) - g, h * (H - g) - g]); };
function cellDraw(x, im, [a, b, w, h], round) { x.save(); x.beginPath(); x.roundRect(a, b, w, h, Math.min(w, h) / 2 * round / 100); x.clip(); const c = im.cv, k = Math.max(w / c.width, h / c.height) * im.z, W = c.width * k, H = c.height * k, mx = (W - w) / 2, my = (H - h) / 2; im.x = clip(im.x, -1, 1); im.y = clip(im.y, -1, 1); x.imageSmoothingQuality = 'high'; x.drawImage(c, a - mx + im.x * mx, b - my + im.y * my, W, H); x.restore(); return [mx, my]; }
function joinDraw(c, final) { const x = pen2d(c), W = c.width, H = c.height; x.fillStyle = cg.bg; x.fillRect(0, 0, W, H); boxes(W, H).forEach((b, i) => { cellDraw(x, cg.imgs[i], b, cg.round); if (!final && i === cg.sel) { x.strokeStyle = '#5ce1e6'; x.lineWidth = Math.max(3, W / 200); x.beginPath(); x.roundRect(...b, Math.min(b[2], b[3]) / 2 * cg.round / 100); x.stroke(); } }); }
const joinNeed = () => { if (!cgRaf) cgRaf = requestAnimationFrame(() => { cgRaf = 0; const c = $('#pjoinv'); if (!c || !cg) return; const [W, H] = joinSize(1500); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } joinDraw(c); }); };
async function joinStart(files) { const imgs = await loadAll(files.slice(0, 9)); if (imgs.length < 2) { say('拼圖要選兩張以上的照片。'); return; } cg = { imgs, plan: PLANS[imgs.length][0], ratio: '1', gap: 12, round: 6, bg: '#ffffff', sel: -1 }; edited = true; render(); if (files.length > 9) say('一次最多拼 9 張，已放入前 9 張。'); }
async function loadAll(files) { const out1 = []; say('正在打開照片⋯⋯', true); try { for (const f of files) out1.push({ cv: await toCanvas(f, TOUCH ? 3e6 : 9e6), x: 0, y: 0, z: 1 }); say(''); } catch (e) { say(''); throw e; } return out1; }
async function joinAdd(files) { const room = 9 - cg.imgs.length; if (room < 1) { say('一次最多拼 9 張。'); return; } cg.imgs.push(...await loadAll(files.slice(0, room))); cg.plan = PLANS[cg.imgs.length][0]; cg.sel = -1; render(); }
const joinView = () => `<main class="ped join"><section class="pstage"><div id="pwrap"><canvas id="pjoinv" aria-label="拼圖預覽"></canvas></div></section><aside class="ppanel" id="ppanel"></aside></main>`;
function joinPanel() {
  $('#ppanel').innerHTML = `${cg.sel >= 0 ? `<div class="set"><span>選到的照片</span><label class="sl"><span>放大</span><input type="range" min="100" max="400" data-j="z"><strong></strong></label><div class="grid4"><button class="b" data-do="jnext">往後換</button><button class="b" data-do="jswap">換一張</button><button class="b no" data-do="jdel" ${cg.imgs.length < 3 ? 'disabled' : ''}>拿掉</button><button class="b" data-do="jdone">完成</button></div></div><hr>` : '<p class="soft">拖曳照片可以調整位置，拖到另一格會互換。</p>'}
<div class="set"><span>版型</span><div class="plans">${PLANS[cg.imgs.length].map((p) => `<button data-do="jplan" data-v="${p}" class="${cg.plan === p ? 'on' : ''}" aria-label="版型"><svg viewBox="0 0 40 40">${cells(p).map(([x, y, w, h]) => `<rect x="${x * 40 + 1}" y="${y * 40 + 1}" width="${w * 40 - 2}" height="${h * 40 - 2}" rx="1.500"/>`).join('')}</svg></button>`).join('')}</div></div>
<div class="set"><span>比例</span><div class="chips wrapped">${CROPS.slice(2).map(([v, t]) => `<button data-do="jratio" data-v="${v}" class="${cg.ratio === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
<label class="sl"><span>間距</span><input type="range" min="0" max="60" data-j="gap"><strong></strong></label><label class="sl"><span>圓角</span><input type="range" min="0" max="100" data-j="round"><strong></strong></label><div class="set"><span>底色</span>${colors(cg.bg, 'jbg')}</div><button class="b" data-do="jadd" ${cg.imgs.length > 8 ? 'disabled' : ''}>再加照片</button>`;
  $$('[data-j]').forEach((i) => { const k = i.dataset.j, v = k === 'z' ? Math.round(cg.imgs[cg.sel].z * 100) : cg[k]; i.value = v; i.nextElementSibling.textContent = v; });
}
function startJoin() {
  colHost = null; joinPanel(); joinNeed(); const c = $('#pjoinv'), spot1 = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; }, cell = (p) => boxes(c.width, c.height).findIndex(([a, b, w, h]) => p[0] >= a && p[0] <= a + w && p[1] >= b && p[1] <= b + h), span1 = (i) => { const [, , w, h] = boxes(c.width, c.height)[i], im = cg.imgs[i], k = Math.max(w / im.cv.width, h / im.cv.height) * im.z; return [(im.cv.width * k - w) / 2, (im.cv.height * k - h) / 2]; };
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); const p = spot1(e); cgFing.set(e.pointerId, p); if (cgFing.size === 2 && cgDrag) { const [a, b] = [...cgFing.values()]; cgDrag.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); cgDrag.z = cg.imgs[cgDrag.i].z; return; } const i = cell(p); if (i < 0) return; const im = cg.imgs[i], [mx, my] = span1(i); cgDrag = { i, p, x: im.x * mx, y: im.y * my, moved: 0 }; };
  c.onpointermove = (e) => { if (!cgFing.has(e.pointerId) || !cgDrag) return; const p = spot1(e); cgFing.set(e.pointerId, p); const im = cg.imgs[cgDrag.i]; if (cgDrag.pinch && cgFing.size === 2) { const [a, b] = [...cgFing.values()]; im.z = clip(cgDrag.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / cgDrag.pinch, 1, 4); cgDrag.moved = 99; joinNeed(); return; } if (cgDrag.pinch) return; cgDrag.moved = Math.max(cgDrag.moved, Math.hypot(p[0] - cgDrag.p[0], p[1] - cgDrag.p[1])); if (cgDrag.moved < 8) return; const [mx, my] = span1(cgDrag.i); im.x = mx > 1 ? clip((cgDrag.x + p[0] - cgDrag.p[0]) / mx, -1, 1) : 0; im.y = my > 1 ? clip((cgDrag.y + p[1] - cgDrag.p[1]) / my, -1, 1) : 0; joinNeed(); };
  c.onpointerup = c.onpointercancel = (e) => { const p = cgFing.get(e.pointerId); cgFing.delete(e.pointerId); if (!cgDrag || cgFing.size) return; const g = cgDrag; cgDrag = null; if (g.pinch) { joinPanel(); return; } const to = cell(p); if (g.moved < 8) { cg.sel = cg.sel === g.i ? -1 : g.i; } else if (to >= 0 && to !== g.i) { swapTwo(g.i, to); } joinPanel(); joinNeed(); };
}
function swapTwo(a, b) { const l = cg.imgs;[l[a], l[b]] = [l[b], l[a]]; for (const i of [l[a], l[b]]) Object.assign(i, { x: 0, y: 0, z: 1 }); cg.sel = -1; }
function joinFull() { const [W, H] = joinSize(TOUCH ? 2400 : 3000), c = make(W, H); joinDraw(c, true); return c; }

// ---------- 按鈕 ----------
const add = (i) => { mark('add' + Date.now()); const f = plan(ph.geo, ph.base), base1 = Math.min(f.w, f.h), n = { id: uid(), er: [], a: 0, x: f.w / 2, y: f.h / 2, ...i, k: i.k * base1 }; ph.items = [...ph.items, n]; sel = n; view = { k: 1, x: 0, y: 0 }; drawPanel(); need(3); };
const change = (part, key) => { if (!sel) return; mark(key || 'change'); Object.assign(own(sel), part); need(1); };
const reorder = (top) => { if (!sel) return; mark('order'); const o = ph.items.filter((i) => i !== sel); ph.items = top ? [...o, sel] : [sel, ...o]; need(1); };
Object.assign(act, {
  popen: () => choose1('photo'), pjoin: () => choose1('join', true), pdemo: async () => { const r = await fetch(window.DEMO1); await openOne(new File([await r.blob()], '範例照片.jpg', { type: 'image/jpeg' })); },
  pclose: () => { if (edited && !confirm('這張照片還沒輸出，確定要換嗎？')) return; ph = cg = null; edited = false; past = []; next = []; skin = null; work = spareC = null; texts.clear(); render(); },
  ptool: (b) => setTool(b.dataset.v), pundo: () => travel(past, next), predo: () => travel(next, past), pfit: () => { view = { k: 1, x: 0, y: 0 }; bars(); need(3); },
  pratio: (b) => setRatio(b.dataset.v), pcropreset: () => { mark('crop0'); ratio = 'free'; setGeo({ ...ph.geo, ang: 0, crop: [0, 0, 1, 1] }); panelUi(); need(3); },
  pturn: (b) => { const g = ph.geo, [x0, y0, x1, y1] = g.crop, v = b.dataset.v; mark('turn' + Date.now()); setGeo(v === 'r' ? { ...g, rot: (g.rot + (g.flip ? 3 : 1)) % 4, crop: [1 - y1, x0, 1 - y0, x1] } : v === 'l' ? { ...g, rot: (g.rot + (g.flip ? 1 : 3)) % 4, crop: [y0, 1 - x1, y1, 1 - x0] } : v === 'h' ? { ...g, flip: !g.flip, ang: -g.ang, crop: [1 - x1, y0, 1 - x0, y1] } : { ...g, flip: !g.flip, rot: (g.rot + 2) % 4, ang: -g.ang, crop: [x0, 1 - y1, x1, 1 - y0] }); if (v === 'l' || v === 'r') ratio = 'free'; panelUi(); need(3); },
  ptune: (b) => { tuneTab = b.dataset.v; drawPanel(); need(2); }, pauto: () => tweak('auto' + Date.now(), autoColor(sample(160, 90))), pskin: (b) => { const [smooth, bright] = b.dataset.v.split(',').map(Number); mark('skin'); ph.fx = { ...ph.fx, smooth, bright }; panelUi(); need(2); },
  ppen: (b) => { brush.kind = b.dataset.v; drawPanel(); }, pink: (b) => { brush.c = b.dataset.v; drawPanel(); },
  paddtext: () => { add({ t: 'text', text: '輸入文字', style: 'plain', hue: 0, tall: false, k: .12 }); const t = $('#ptext'); if (t) { t.focus(); t.select(); } },
  pstyle: async (b) => { if (!sel || sel.t !== 'text') { add({ t: 'text', text: '輸入文字', style: b.dataset.v, hue: 0, tall: false, k: .12 }); return; } change({ style: b.dataset.v }); $$('#pstyles button').forEach((x) => x.classList.toggle('on', x === b)); }, ptall: (b) => { change({ tall: !sel.tall }); b.classList.toggle('on', sel.tall); },
  psticktab: (b) => { stickTab = b.dataset.v; drawPanel(); }, padd: (b) => add({ t: 'emoji', text: b.dataset.v, k: .24 }), paddshape: (b) => add({ t: 'shape', id2: b.dataset.v, c: SHAPE[b.dataset.v][2], k: .003 }), paddimg: () => choose1('sticker'),
  pcolor: (b) => { change({ c: b.dataset.v }, 'color'); drawPanel(); }, pdel: () => { if (!sel) return; mark('del' + Date.now()); ph.items = ph.items.filter((i) => i !== sel); sel = null; drawPanel(); need(1); }, pcopy: () => { if (!sel) return; mark('copy' + Date.now()); const f = plan(ph.geo, ph.base), n = { ...sel, id: uid(), x: sel.x + f.w * .05, y: sel.y + f.h * .05, er: [...sel.er] }; ph.items = [...ph.items, n]; sel = n; need(1); }, pfront: () => reorder(true), pback: () => reorder(false),
  pout: async (b) => { say('正在輸出⋯⋯', true); await pause(); try { if (cg) await deliver(joinFull(), '拼圖', b.dataset.v, true); else await deliver(await finish(), ph.name, b.dataset.v); edited = false; } catch (e) { say(''); throw e; } },
  pcontinue: () => { const c = joinFull(); open(c, '拼圖.jpg'); edited = true; }, jplan: (b) => { cg.plan = b.dataset.v; joinPanel(); joinNeed(); }, jratio: (b) => { cg.ratio = b.dataset.v; joinPanel(); joinNeed(); }, jbg: (b) => { cg.bg = b.dataset.v; joinPanel(); joinNeed(); }, jadd: () => choose1('join', true), jswap: () => choose1('cell'), jdone: () => { cg.sel = -1; joinPanel(); joinNeed(); },
  jnext: () => { const a = cg.sel, b = (a + 1) % cg.imgs.length; swapTwo(a, b); cg.sel = b; joinPanel(); joinNeed(); }, jdel: () => { cg.imgs.splice(cg.sel, 1); cg.sel = -1; cg.plan = PLANS[cg.imgs.length][0]; joinPanel(); joinNeed(); }
});
document.addEventListener('input', (e) => {
  const t = e.target; if (t.dataset.j && cg) { const v = Number(t.value); if (t.dataset.j === 'z') cg.imgs[cg.sel].z = v / 100; else cg[t.dataset.j] = v; t.nextElementSibling.textContent = v; joinNeed(); return; }
  if (t.dataset.ink) { if (t.dataset.ink === 'pink') brush.c = t.value; else if (t.dataset.ink === 'pcolor') change({ c: t.value }, 'color'); else { cg.bg = t.value; joinNeed(); } t.parentNode.style.setProperty('--c', t.value); return; }
  if (!ph) return; if (t.id === 'ptext' && sel) { change({ text: t.value.trim() ? t.value : ' ' }, 'words'); clearTimeout(styleThumbs.t); styleThumbs.t = setTimeout(styleThumbs, 300); return; }
  const k = t.dataset.p; if (!k) return; const v = Number(t.value); if (k === 'heal' || k === 'w') brush[k] = v; else if (k === 'hue') change({ hue: v }, 'hue'); else if (k === 'ang') { mark('ang'); setGeo({ ...ph.geo, ang: v }); need(3); } else { mark('fx' + k); ph.fx = { ...ph.fx, [k]: v }; need(2); } t.nextElementSibling.textContent = v + (k === 'ang' ? '°' : '');
});
document.addEventListener('change', async (e) => {
  const t = e.target; if (t.id !== 'pick' || !t.files.length) return; const f = [...t.files], w = t.dataset.for;
  try { if (w === 'photo') await openOne(f[0]); else if (w === 'join') await (cg ? joinAdd(f) : joinStart(f)); else if (w === 'cell') { const [n] = await loadAll(f.slice(0, 1)); cg.imgs[cg.sel] = n; joinPanel(); joinNeed(); } else if (w === 'sticker') add({ t: 'img', cv: await toCanvas(f[0], 4e6), k: .5 }); } catch (x) { oops(x); } finally { t.multiple = false; }
});
document.addEventListener('keydown', (e) => {
  if (!ph || !$('#pview') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range') return; const k = e.key.toLowerCase();
  if ((e.metaKey || e.ctrlKey) && k === 'z') { e.preventDefault(); e.shiftKey ? travel(next, past) : travel(past, next); } else if ((e.metaKey || e.ctrlKey) && k === 'y') { e.preventDefault(); travel(next, past); } else if ((k === 'delete' || k === 'backspace') && sel) { e.preventDefault(); act.pdel(); } else if ((k === '[' || k === ']') && ['heal', 'draw'].includes(tool)) { const n = tool === 'heal' ? 'heal' : 'w'; brush[n] = clip(brush[n] + (k === ']' ? 4 : -4), 4, 90); panelUi(); need(1); }
});
window.photoTest = () => ({ ph, sel, view, tool, past, next, brush, fit, heal, finish, plan, cg });
})();
