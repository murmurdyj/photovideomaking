/* 影片引擎：預覽和輸出走同一份計算。畫面用瀏覽器內建的解碼，聲音自己混，所以電腦和手機做出來一樣。
   時間軸單位是秒；聲音一律換成 48000 Hz 雙聲道再混。 */
'use strict';
const Reel = (() => {
let MB = null; const lib = async () => MB || (MB = await import(new URL('vendor/mediabunny.mjs', document.baseURI).href));
const RATE = 48000, mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const lim = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------- 素材 ----------
async function openMedia(src, kind) {
  if (kind === 'image') { const url = typeof src === 'string' ? src : URL.createObjectURL(src), i = new Image(); await new Promise((ok, no) => { i.onload = ok; i.onerror = () => no(new Error('這張照片打不開。')); i.src = url; }); const k = Math.min(1, 3840 / Math.max(i.naturalWidth, i.naturalHeight)), c = mk(i.naturalWidth * k, i.naturalHeight * k), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); if (typeof src !== 'string') URL.revokeObjectURL(url); return { kind, still: c, okV: true, okA: true, fps: 30, w: c.width, h: c.height, dur: Infinity }; }
  const M = await lib(), input = new M.Input({ formats: M.ALL_FORMATS, source: typeof src === 'string' ? new M.UrlSource(new URL(src, document.baseURI).href) : new M.BlobSource(src) });
  let v = null, a = null; try { v = await input.getPrimaryVideoTrack(); a = await input.getPrimaryAudioTrack(); } catch (e) { throw new Error('這個檔案打不開，可能不是支援的格式，或是檔案不完整。'); }
  if (!v && !a) throw new Error('這個檔案裡沒有影像也沒有聲音。');
  const t0 = Math.max(0, await (v || a).getFirstTimestamp()), end = await input.computeDuration(), m = { kind: v ? 'video' : 'audio', input, t0, dur: end - t0, v: null, a: null, okV: true, okA: true, hdr: false, fps: 30, w: 0, h: 0 };
  if (v) { m.okV = await v.canDecode(); m.hdr = await v.hasHighDynamicRange().catch(() => false); m.w = await v.getDisplayWidth(); m.h = await v.getDisplayHeight(); const s = await v.computePacketStats(90).catch(() => null); if (s) m.fps = s.averagePacketRate; if (m.okV) m.v = new M.VideoSampleSink(v); }
  if (a) { m.okA = await a.canDecode(); m.rate = await a.getSampleRate(); m.chs = await a.getNumberOfChannels(); if (m.okA) m.a = new M.AudioSampleSink(a); } m.sound = Boolean(a); return m;
}

// ---------- 取影格 ----------
class Frames {
  constructor(med, rev, long) { this.m = med; this.rev = rev; this.long = long; this.it = this.cur = this.next = null; this.bag = []; this.pool = []; }
  async pull() { const r = await this.it.next(); return r.done ? null : r.value; }
  async restart(t) { this.drop(); this.it = this.m.v.samples(Math.max(this.m.t0, t)); this.cur = await this.pull(); this.next = this.cur && await this.pull(); if (!this.cur) this.cur = await this.m.v.getSample(this.m.t0 + this.m.dur); }
  drop() { if (this.it) this.it.return().catch(() => {}); if (this.cur) this.cur.close(); if (this.next) this.next.close(); this.it = this.cur = this.next = null; }
  async at(s) {      // s 是素材裡的秒數，回傳那一刻該顯示的影格
    if (this.m.still) return this.m.still; if (!this.m.v) return null; const t = this.m.t0 + lim(s, 0, this.m.dur); if (this.rev) return this.behind(t);
    if (!this.it || !this.cur || t < this.cur.timestamp - .0015 || t > (this.next || this.cur).timestamp + 1.2 && this.next) await this.restart(t);
    while (this.next && this.next.timestamp <= t + .0005) { this.cur.close(); this.cur = this.next; this.next = await this.pull(); } return this.cur;
  }
  async behind(t) {      // 倒轉：一次解一小段，存成小圖，再倒著拿
    const has = () => { let hit = null; for (const f of this.bag) if (f.t <= t + .0005 && (!hit || f.t > hit.t)) hit = f; return hit; }; let f = this.lo !== undefined && t >= this.lo - .0005 && t < this.hi + .001 ? has() : null; if (f) return f.c;
    this.hi = t + .02; this.lo = Math.max(this.m.t0, t - .3); this.pool.push(...this.bag.map((b) => b.c)); this.bag = [];
    for await (const s of this.m.v.samples(this.lo, this.hi)) { const k = Math.min(1, this.long / Math.max(s.displayWidth, s.displayHeight)), w = Math.round(s.displayWidth * k), h = Math.round(s.displayHeight * k), c = this.pool.pop() || mk(w, h); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } s.draw(c.getContext('2d'), 0, 0, w, h); this.bag.push({ t: s.timestamp, c }); s.close(); }
    if (this.bag.length) this.lo = Math.min(this.lo, this.bag[0].t); f = has() || this.bag[0]; return f ? f.c : null;
  }
  close() { this.drop(); for (const b of [...this.bag.map((b) => b.c), ...this.pool]) b.width = b.height = 1; this.bag = []; this.pool = []; }
}

// ---------- 聲音 ----------
const TAPS = 16, STEPS = 256, sincOf = new Map();
function sinc(cut) { const key = Math.round(cut * 1000); let t = sincOf.get(key); if (t) return t; t = new Float32Array((STEPS + 1) * TAPS); for (let s = 0; s <= STEPS; s++) { let sum = 0; for (let i = 0; i < TAPS; i++) { const x = i - TAPS / 2 + 1 - s / STEPS, w = .5 + .5 * Math.cos(Math.PI * x / (TAPS / 2)), v = (Math.abs(x) < 1e-9 ? cut : Math.sin(Math.PI * x * cut) / (Math.PI * x)) * (Math.abs(x) < TAPS / 2 ? w : 0); t[s * TAPS + i] = v; sum += v; } for (let i = 0; i < TAPS; i++) t[s * TAPS + i] /= sum; } sincOf.set(key, t); return t; }
class Tape {      // 從素材讀出任意一段聲音
  constructor(med) { this.m = med; this.bufs = []; this.it = null; }
  async need(a, b) {
    const R = this.m.rate, first = this.bufs[0], last = this.bufs.at(-1); if (!this.it || first && a < first.at && a >= 0 || last && a > last.at + last.n + R || !last && this.dry) { if (this.it) this.it.return().catch(() => {}); this.bufs = []; this.dry = false; this.it = this.m.a.samples(this.m.t0 + Math.max(0, a / R)); }
    while (!this.dry && (!this.bufs.length || this.bufs.at(-1).at + this.bufs.at(-1).n < b)) {
      const r = await this.it.next(); if (r.done) { this.dry = true; break; } const s = r.value, n = s.numberOfFrames, C = Math.min(s.numberOfChannels, 6), ch = []; for (let c = 0; c < C; c++) { const d = new Float32Array(n); s.copyTo(d, { planeIndex: c, format: 'f32-planar' }); ch.push(d); }
      let L = ch[0], Q = ch[1] || ch[0]; if (C > 2) { const l = new Float32Array(n), q = new Float32Array(n), lo = C > 5 ? 4 : 3; for (let i = 0; i < n; i++) { const m = ch[2][i] * .5; l[i] = ch[0][i] * .7 + m + (ch[lo] ? ch[lo][i] * .35 : 0); q[i] = ch[1][i] * .7 + m + (ch[lo + 1] ? ch[lo + 1][i] * .35 : 0); } L = l; Q = q; }
      this.bufs.push({ at: Math.round((s.timestamp - this.m.t0) * s.sampleRate), n, L, Q }); s.close();
    }
    while (this.bufs.length > 2 && this.bufs[0].at + this.bufs[0].n < a - R * .3) this.bufs.shift();
  }
  async raw(a, n) { await this.need(a, a + n); const L = new Float32Array(n), Q = new Float32Array(n); for (const b of this.bufs) { const from = Math.max(a, b.at), to = Math.min(a + n, b.at + b.n); if (to > from) { L.set(b.L.subarray(from - b.at, to - b.at), from - a); Q.set(b.Q.subarray(from - b.at, to - b.at), from - a); } } return [L, Q]; }
  async read(p, n) {      // p 和 n 都以 48000 Hz 計
    const r = this.m.rate / RATE; if (r === 1) return this.raw(p, n); const from = Math.floor(p * r) - TAPS, [L, Q] = await this.raw(from, Math.ceil(n * r) + TAPS * 2 + 2), T = sinc(Math.min(1, 1 / r) * .97), l = new Float32Array(n), q = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (p + i) * r - from, k = Math.floor(x), s = Math.round((x - k) * STEPS) * TAPS, b = k - TAPS / 2 + 1; let u = 0, v = 0; for (let j = 0; j < TAPS; j++) { u += L[b + j] * T[s + j]; v += Q[b + j] * T[s + j]; } l[i] = u; q[i] = v; } return [l, q];
  }
  close() { if (this.it) this.it.return().catch(() => {}); this.it = null; this.bufs = []; }
}
const HOP = 960, WIN = HOP * 2, SEEK = 480, HANN = Float32Array.from({ length: WIN }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * (i + .5) / WIN));
class Voice {      // 一段聲音：可以變速（音高不變）和倒著放
  constructor(tape, a, b, speed, rev, from) { this.t = tape; this.a = Math.round(a * RATE); this.len = Math.max(1, Math.round((b - a) * RATE)); this.s = speed; this.rev = rev; this.pos = from; this.k = Math.floor(from / HOP); this.skip = from - this.k * HOP; this.ola = null; this.left = [new Float32Array(0), new Float32Array(0)]; this.prev = null; }
  async src(p, n) { if (!this.rev) return this.t.read(this.a + p, n); const r = await this.t.read(this.a + this.len - p - n, n); r[0].reverse(); r[1].reverse(); return r; }
  async pull(n) {
    if (Math.abs(this.s - 1) < .001) { const r = await this.src(this.pos, n); this.pos += n; return r; }
    const L = new Float32Array(n), Q = new Float32Array(n); let got = 0;
    while (got < n) {
      if (!this.left[0].length) { await this.grain(); continue; } const m = Math.min(n - got, this.left[0].length); L.set(this.left[0].subarray(0, m), got); Q.set(this.left[1].subarray(0, m), got); this.left = [this.left[0].subarray(m), this.left[1].subarray(m)]; got += m;
    } return [L, Q];
  }
  async grain() {      // 重疊相加：每次找和上一段接得最順的位置
    const nom = Math.round((this.k + 1) * HOP * this.s) - HOP, [L, Q] = await this.src(nom - SEEK, WIN + SEEK * 2 + HOP); let d = SEEK;
    if (this.prev) { let best = -Infinity; const g = this.prev; const score = (o, st) => { let x = 0, e = 1e-6; for (let i = 0; i < WIN; i += st) { const v = L[o + i] + Q[o + i]; x += v * g[i]; e += v * v; } return x / Math.sqrt(e); }; for (let o = 0; o <= SEEK * 2; o += 12) { const v = score(o, 8); if (v > best) { best = v; d = o; } } const c = d; for (let o = Math.max(0, c - 11); o <= Math.min(SEEK * 2, c + 11); o++) { const v = score(o, 4); if (v > best) { best = v; d = o; } } }
    const g = new Float32Array(WIN); for (let i = 0; i < WIN; i++) { const j = d + HOP + i; g[i] = j < L.length ? L[j] + Q[j] : 0; } this.prev = g;
    const o = this.ola || [new Float32Array(HOP), new Float32Array(HOP)], first = !this.ola, l = new Float32Array(HOP), q = new Float32Array(HOP), nl = new Float32Array(HOP), nq = new Float32Array(HOP);
    for (let i = 0; i < HOP; i++) { const w = first ? 1 : HANN[i]; l[i] = o[0][i] + L[d + i] * w; q[i] = o[1][i] + Q[d + i] * w; nl[i] = L[d + HOP + i] * HANN[HOP + i]; nq[i] = Q[d + HOP + i] * HANN[HOP + i]; } this.ola = [nl, nq]; this.k++; this.left = this.skip ? [l.subarray(this.skip), q.subarray(this.skip)] : [l, q]; this.skip = 0;
  }
}

// ---------- 時間軸 ----------
const lenOf = (c) => (c.b - c.a) / (c.speed || 1);
function lay(edit) {      // 每一段在時間軸上的位置；轉場會讓兩段重疊
  const out = []; let t = 0; edit.clips.forEach((c, i) => { const n = lenOf(c), prev = out[i - 1], tr = prev && edit.clips[i - 1].trans, d = tr && tr.kind !== 'none' ? Math.min(tr.d, prev.n / 2, n / 2) : 0; t -= d; out.push({ c, at: t, n, d, kind: d ? tr.kind : 'none' }); t += n; }); return { rows: out, total: t };
}
const totalOf = (edit) => { const t = lay(edit).total; return t || Math.max(0, ...edit.titles.map((v) => v.b), ...edit.music.map((v) => v.at + v.n)); };

class Mixer {
  constructor(edit, media, from, only) {
    this.T = Math.round(from * RATE); const { rows, total } = lay(edit); this.end = Math.round((total || totalOf(edit)) * RATE); this.list = []; this.duck = 1; this.g = 1; this.tapes = [];
    rows.forEach((r, i) => { const m = media[r.c.m]; if (!m || !m.a || r.c.mute || !(r.c.vol > 0)) return; const nx = rows[i + 1]; this.add(m, r.at, r.n, r.c.a, r.c.b, r.c.speed || 1, r.c.rev, { vol: r.c.vol / 100, x0: r.d, x1: nx ? nx.d : 0, talk: true }); });
    if (!only) for (const s of edit.music) { const m = media[s.m]; if (!m || !m.a || !(s.vol > 0)) continue; const one = s.b - s.a; for (let k = 0; k * one < s.n - .02; k++) this.add(m, s.at + k * one, Math.min(one, s.n - k * one), s.a, s.b, 1, false, { vol: s.vol / 100, m0: s.at, m1: s.at + s.n, fi: s.fi || 0, fo: s.fo || 0, duck: s.duck, loop: k > 0 }); }
  }
  add(m, at, n, a, b, speed, rev, o) { this.list.push({ m, at: Math.round(at * RATE), n: Math.round(n * RATE), a, b, speed, rev, ...o, v: null }); }
  async block(n) {
    const T = this.T, L = new Float32Array(n), Q = new Float32Array(n), talk = [new Float32Array(n), new Float32Array(n)], songs = [];
    for (const i of this.list) {
      const from = Math.max(T, i.at), to = Math.min(T + n, i.at + i.n); if (to <= from) { if (i.v && i.at + i.n <= T) { i.v.t.close(); i.v = null; } continue; }
      if (!i.v) i.v = new Voice(new Tape(i.m), i.a, i.b, i.speed, i.rev, from - i.at); const [l, q] = await i.v.pull(to - from), ramp = 144;
      for (let k = 0; k < l.length; k++) {
        const p = from + k - i.at, r = i.n - p; let g = i.vol; const x0 = (i.x0 || 0) * RATE, x1 = (i.x1 || 0) * RATE;
        if (x0 && p < x0) g *= Math.sin(p / x0 * Math.PI / 2); else if (p < ramp && !i.loop) g *= p / ramp; if (x1 && r < x1) g *= Math.sin(r / x1 * Math.PI / 2); else if (r < ramp) g *= r / ramp;
        if (i.fi || i.fo) { const w = (from + k) / RATE; if (i.fi) g *= lim((w - i.m0) / i.fi, 0, 1); if (i.fo) g *= lim((i.m1 - w) / i.fo, 0, 1); } l[k] *= g; q[k] *= g;
      }
      if (i.talk) { const o = from - T; for (let k = 0; k < l.length; k++) { talk[0][o + k] += l[k]; talk[1][o + k] += q[k]; } } else songs.push([from - T, l, q, i.duck]);
    }
    const gain = new Float32Array(n); for (let k = 0; k < n; k += 480) { let e = 0; const w = Math.min(480, n - k); for (let j = 0; j < w; j++) { const v = talk[0][k + j] + talk[1][k + j]; e += v * v; } const want = Math.sqrt(e / w) / 2 > .012 ? .28 : 1; const old = this.duck; this.duck += (want - this.duck) * (want < this.duck ? .12 : .022); for (let j = 0; j < w; j++) gain[k + j] = old + (this.duck - old) * j / w; }
    L.set(talk[0]); Q.set(talk[1]); for (const [o, l, q, d] of songs) for (let k = 0; k < l.length; k++) { const g = d ? gain[o + k] : 1; L[o + k] += l[k] * g; Q[o + k] += q[k] * g; }
    const tame = (v) => { const a = Math.abs(v); return a <= .9 ? v : Math.sign(v) * (.9 + .099 * Math.tanh((a - .9) / .099)); }; for (let k = 0; k < n; k++) { L[k] = tame(L[k]); Q[k] = tame(Q[k]); }
    this.T += n; return [L, Q];
  }
  close() { for (const i of this.list) if (i.v) { i.v.t.close(); i.v = null; } }
}

// ---------- 畫面 ----------
class Painter {
  constructor(media) { this.media = media; this.frames = new Map(); this.layers = []; this.gl = null; this.cards = new Map(); this.busy = Promise.resolve(); }
  layer(i, W, H) { const c = this.layers[i] || (this.layers[i] = mk(W, H)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } return c; }
  source(c, long) { const key = c.id + '|' + c.m + '|' + Boolean(c.rev) + '|' + long; let f = this.frames.get(key); if (!f) { f = new Frames(this.media[c.m], c.rev, long); this.frames.set(key, f); } f.used = this.tick; return f; }
  tidy() { for (const [k, f] of this.frames) if (this.tick - f.used > 2) { f.close(); this.frames.delete(k); } }
  close() { for (const f of this.frames.values()) f.close(); this.frames.clear(); this.cards.clear(); }
  draw(x, edit, t, opt = {}) { const run = this.busy.then(() => this.paint(x, edit, t, opt)); this.busy = run.catch(() => {}); return run; }      // 一次只畫一格
  async paint(x, edit, t, opt) {
    const W = x.canvas.width, H = x.canvas.height, { rows, total } = lay(edit); this.tick = (this.tick || 0) + 1; const now1 = rows.filter((r) => t >= r.at - 1e-6 && t < r.at + r.n - 1e-6); if (!now1.length && rows.length && t >= total - 1e-6) now1.push(rows.at(-1)); const got = [];
    for (const r of now1.slice(-2)) { if (!this.media[r.c.m]) { got.push(null); continue; } const p = lim(t - r.at, 0, r.n - .001) * (r.c.speed || 1), s = r.c.rev ? r.c.b - p - .001 : r.c.a + p; got.push(await this.source(r.c, Math.max(W, H)).at(s)); }
    if (opt.ahead) { const nx = rows.find((r) => r.at > t && r.at - t < 1); if (nx && this.media[nx.c.m] && this.media[nx.c.m].v && !nx.c.rev) { const f = this.source(nx.c, Math.max(W, H)); if (!f.it && !f.warm) f.warm = f.at(nx.c.a).catch(() => {}); } }
    if (opt.stale && opt.stale()) return false; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); const two = now1.slice(-2);
    if (two.length === 1) this.clip(x, two[0], got[0], t, W, H);
    else if (two.length === 2) {
      const b = two[1], p = lim((t - b.at) / b.d, 0, 1), k = b.kind, A = this.layer(1, W, H), B = this.layer(2, W, H); for (const [c, r, g] of [[A, two[0], got[0]], [B, b, got[1]]]) { const y = c.getContext('2d'); y.fillStyle = '#000'; y.fillRect(0, 0, W, H); this.clip(y, r, g, t, W, H); } const e = p * p * (3 - 2 * p);
      if (k === 'black' || k === 'white') { x.fillStyle = k === 'black' ? '#000' : '#fff'; x.fillRect(0, 0, W, H); x.globalAlpha = Math.abs(1 - 2 * p); x.drawImage(p < .5 ? A : B, 0, 0); }
      else if (k === 'slide') { x.drawImage(A, -W * e, 0); x.drawImage(B, W * (1 - e), 0); } else if (k === 'wipe') { x.drawImage(A, 0, 0); const w = Math.round(W * e); if (w > 0) x.drawImage(B, 0, 0, w, H, 0, 0, w, H); }
      else if (k === 'zoom') { x.drawImage(B, 0, 0); const z = 1 + e * .6; x.globalAlpha = 1 - e; x.drawImage(A, W / 2 * (1 - z), H / 2 * (1 - z), W * z, H * z); } else { x.drawImage(A, 0, 0); x.globalAlpha = p; x.drawImage(B, 0, 0); } x.globalAlpha = 1;
    }
    for (const v of edit.titles) if (t >= v.a && t < v.b) this.title(x, v, t - v.a); const s = edit.subs.find((v) => t >= v.a && t < v.b); if (s && s.text.trim()) subtitle(x, s.text, edit.sub, W, H); this.tidy(); return true;
  }
  clip(x, r, f, t, W, H) {
    if (!f) return; const c = r.c, k = JSON.stringify(c.col || null), colored = c.col && k !== PLAIN; let y = x, L = null; if (colored) { L = this.layer(0, W, H); y = L.getContext('2d'); y.setTransform(1, 0, 0, 1, 0, 0); y.fillStyle = '#000'; y.fillRect(0, 0, W, H); }
    const w0 = f.displayWidth || f.width, h0 = f.displayHeight || f.height, turn = (c.rot || 0) % 4, w = turn % 2 ? h0 : w0, h = turn % 2 ? w0 : h0, put = (g, dx, dy, dw, dh) => { g.save(); g.imageSmoothingQuality = 'high'; g.translate(dx + dw / 2, dy + dh / 2); if (c.mir) g.scale(-1, 1); g.rotate(turn * Math.PI / 2); const [a, b] = turn % 2 ? [dh, dw] : [dw, dh]; if (f.draw) f.draw(g, -a / 2, -b / 2, a, b); else g.drawImage(f, -a / 2, -b / 2, a, b); g.restore(); };
    const p = lim((t - r.at) / r.n, 0, 1), z = (c.zoom || 100) / 100 * (c.ken === 'in' ? 1 + .14 * p : c.ken === 'out' ? 1.14 - .14 * p : 1), s = (c.fit === 'fill' ? Math.max(W / w, H / h) : Math.min(W / w, H / h)) * z, dw = w * s, dh = h * s, ox = Math.max(0, (dw - W) / 2), oy = Math.max(0, (dh - H) / 2);
    if (c.fit === 'blur' && (dw < W - 1 || dh < H - 1)) { const q = Math.max(W / w, H / h), n = this.layer(3, Math.max(2, W / 60), Math.max(2, H / 60)), u = n.width / W, g = n.getContext('2d'), m = this.layer(4, n.width * 6, n.height * 6), l = m.getContext('2d'); put(g, (W - w * q) / 2 * u, (H - h * q) / 2 * u, w * q * u, h * q * u); l.imageSmoothingQuality = 'high'; l.drawImage(n, 0, 0, m.width, m.height); y.imageSmoothingQuality = 'high'; y.drawImage(m, 0, 0, W, H); y.fillStyle = 'rgba(0,0,0,.28)'; y.fillRect(0, 0, W, H); }
    put(y, (W - dw) / 2 + (c.px || 0) / 100 * ox, (H - dh) / 2 + (c.py || 0) / 100 * oy, dw, dh);
    if (colored) { try { if (!this.gl) { this.gl = new Preview(document.createElement('canvas')); this.luts = new Map(); this.gl.canvas.addEventListener('webglcontextlost', () => { this.gl = null; }); } const key = k + Boolean(cubes[c.col.look]); let u = this.luts.get(key); if (!u) { u = bake({ ...FRESH, ...c.col }, cubes); if (this.luts.size > 12) this.luts.clear(); this.luts.set(key, u); } if (this.gl.has !== u) { this.gl.setLut(u); this.gl.has = u; } x.drawImage(this.gl.paint(L), 0, 0); } catch (e) { console.error(e); x.drawImage(L, 0, 0); } }
  }
  title(x, v, t) {
    const W = x.canvas.width, H = x.canvas.height, secs = v.b - v.a, c = { ...CARD0, text: v.text, style: v.style, size: v.size, x: v.x, y: v.y, hue: v.hue || 0, move: v.move, secs, fade: v.move !== 'none', tall: Boolean(v.tall) }, from = settled(c), still = t >= from && t < secs - .26 || v.move === 'none', y = this.layer(5, W, H);
    if (!still) { const g = y.getContext('2d'); g.clearRect(0, 0, W, H); drawFrame(g, c, t); x.drawImage(y, 0, 0); return; }
    const key = JSON.stringify([c, W, H, Painter.fonts]); let k = this.cards.get(v.id); if (!k || k.key !== key) { const o = k ? k.o : mk(W, H); o.width = W; o.height = H; drawFrame(o.getContext('2d'), c, null); k = { key, o }; this.cards.set(v.id, k); } x.drawImage(k.o, 0, 0);
  }
}
let PLAIN = ''; const plain = () => { PLAIN = JSON.stringify(FRESH); };
const SUBS = { line: ['白字黑邊', '#ffffff', '#000000'], yellow: ['黃字黑邊', '#ffe14d', '#000000'], box: ['黑底白字', '#ffffff', null], soft: ['白字陰影', '#ffffff', ''] };
function subtitle(x, text, st, W, H) {
  const px = Math.max(8, st.size / 100 * Math.min(W, H)), [, ink, edge] = SUBS[st.look] || SUBS.line; x.save(); x.font = `${st.look === 'box' ? 500 : 700} ${px}px "PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
  const rows = []; for (const part of text.split('\n')) { let r = ''; for (const w of part.match(/[A-Za-z0-9'’.,%-]+\s*|[\s\S]/gu) || []) { if (r && x.measureText(r + w).width > W * .9) { rows.push(r.trimEnd()); r = w.trimStart(); } else r += w; } if (r) rows.push(r); }
  const lh = px * 1.32, base = st.y / 100 * H; rows.forEach((r, i) => { const y = base - (rows.length - 1 - i) * lh, w = x.measureText(r).width; if (st.look === 'box') { x.fillStyle = 'rgba(0,0,0,.72)'; x.beginPath(); x.roundRect(W / 2 - w / 2 - px * .4, y - px * 1.0, w + px * .8, lh, px * .16); x.fill(); } else if (st.look === 'soft') { x.shadowColor = 'rgba(0,0,0,.85)'; x.shadowBlur = px * .22; x.shadowOffsetY = px * .05; } else { x.lineWidth = px * .19; x.strokeStyle = edge; x.strokeText(r, W / 2, y); } x.fillStyle = ink; x.fillText(r, W / 2, y); x.shadowColor = 'transparent'; }); x.restore();
}

// ---------- 播放 ----------
class Player {
  constructor(canvas, media, tick) { this.c = canvas; this.x = canvas.getContext('2d'); this.media = media; this.p = new Painter(media); this.tick = tick; this.t = 0; this.on = false; this.run = 0; }
  show(edit, t) { this.t = t; const r = this.want = {}; if (this.on) return Promise.resolve(); return this.p.draw(this.x, edit, t, { stale: () => this.want !== r }).catch((e) => console.error(e)); }
  async play(edit) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!this.ac) this.ac = new AC({ sampleRate: RATE, latencyHint: 'playback' }); const ac = this.ac; ac.resume(); const run = ++this.run, end = totalOf(edit); if (this.t >= end - .05) this.t = 0; this.on = true; this.want = null; const from = this.t, mix = this.mix = new Mixer(edit, this.media, from), out = this.out = ac.createGain(); out.connect(ac.destination);
    const B = RATE / 4; let made = 0, base = 0; const feed = async () => { const [l, q] = await mix.block(B); const b = ac.createBuffer(2, B, RATE); b.copyToChannel(l, 0); b.copyToChannel(q, 1); return b; }; const cue = (b) => { const n = ac.createBufferSource(); n.buffer = b; n.connect(out); n.start(base + made / RATE); made += B; };
    const first = [await feed(), await feed()]; await this.p.draw(this.x, edit, from, {}); if (run !== this.run) { mix.close(); return; } base = ac.currentTime + .06; first.forEach(cue);
    (async () => { try { while (run === this.run && from + made / RATE < end + .3) { if (base + made / RATE - ac.currentTime > 1.2) { await new Promise((ok) => setTimeout(ok, 60)); continue; } const b = await feed(); if (run !== this.run) break; cue(b); } } catch (e) { console.error(e); } mix.close(); })();
    while (run === this.run) { const t = from + Math.max(0, ac.currentTime - (ac.outputLatency || 0) - base); if (t >= end) { this.stop(); this.t = end; this.tick(end, true); break; } this.t = t; this.tick(t); await this.p.draw(this.x, edit, t, { ahead: true }).catch((e) => console.error(e)); await new Promise((ok) => requestAnimationFrame(ok)); }
  }
  stop() { if (!this.on) return; this.on = false; this.run++; if (this.out) { this.out.disconnect(); this.out = null; } this.tick(this.t, true); }
  close() { this.stop(); this.p.busy.then(() => this.p.close()); if (this.ac) { this.ac.close(); this.ac = null; } }
}

// ---------- 輸出 ----------
const SIZES = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5], '4:3': [4, 3] };
const frameSize = (ratio, short) => { const [a, b] = SIZES[ratio], k = short / Math.min(a, b), even = (v, n) => Math.round(v * k / n) * n; return [even(a, 8), even(b, 2)]; };
const rateFor = (W, H, fps) => Math.round(W * H * fps * .19 * (fps > 40 ? .75 : 1));
/* 自己把畫面換成標準影片色彩（BT.709、有限範圍），各種播放器和剪輯軟體看到的顏色才會一樣 */
class Packer {
  constructor(W, H) {
    this.W = W; this.H = H; const c = this.c = mk(W / 4, H * 1.5), gl = this.gl = c.getContext('webgl2', { alpha: true, antialias: false }); if (!gl) throw new Error('webgl2'); const sh = (t, src) => { const q = gl.createShader(t); gl.shaderSource(q, src); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); return q; }, p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;precision highp int;uniform sampler2D v;uniform ivec2 s;out vec4 o;const vec3 L=vec3(.2126,.7152,.0722);
float at(int b){int n=s.x*s.y;if(b<n)return(16.+219.*dot(texelFetch(v,ivec2(b%s.x,b/s.x),0).rgb,L))/255.;b-=n;bool u=b<n/4;if(!u)b-=n/4;int w=s.x/2;ivec2 q=ivec2(b%w,b/w)*2;vec3 c=(texelFetch(v,q,0).rgb+texelFetch(v,q+ivec2(1,0),0).rgb+texelFetch(v,q+ivec2(0,1),0).rgb+texelFetch(v,q+ivec2(1,1),0).rgb)*.25;float y=dot(c,L);return(128.+224.*(u?(c.b-y)/1.8556:(c.r-y)/1.5748))/255.;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);int b=(p.y*(s.x/4)+p.x)*4;o=vec4(at(b),at(b+1),at(b+2),at(b+3));}`)); gl.linkProgram(p); gl.useProgram(p); gl.uniform2i(gl.getUniformLocation(p, 's'), W, H);
    gl.activeTexture(gl.TEXTURE1); this.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W / 4, H * 1.5); gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer()); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.t, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.viewport(0, 0, W / 4, H * 1.5); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('fbo');
  }
  pack(src) { const gl = this.gl, out = new Uint8Array(this.W * this.H * 1.5); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, this.W / 4, this.H * 1.5, gl.RGBA, gl.UNSIGNED_BYTE, out); if (gl.isContextLost()) throw new Error('畫面處理中斷了，請再輸出一次。'); return out; }
  close() { const e = this.gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
}
async function render(edit, media, { short, fps, write, job, step, lossless }) {
  const M = await lib(), [W, H] = frameSize(edit.ratio, short), total = totalOf(edit), N = Math.max(1, Math.round(total * fps)); let bitrate = rateFor(W, H, fps);
  const voice = lossless ? 'pcm-s16' : await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: RATE, bitrate: 192000 }) ? 'aac' : 'opus';      // 電腦版先存無損聲音，最後交給 ffmpeg 壓成 AAC
  if (!await M.canEncodeVideo('avc', { width: W, height: H, bitrate })) throw new Error('這個瀏覽器不能輸出影片。電腦請用 Chrome 或 Edge，iPhone 請更新到最新的 iOS。');
  const canvas = mk(W, H), x = canvas.getContext('2d', { alpha: false }), target = write ? new M.StreamTarget(write, { chunked: true, chunkSize: 4 << 20 }) : new M.BufferTarget(), out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: write ? 'reserve' : 'in-memory' }), target }), vs = new M.VideoSampleSource({ codec: 'avc', bitrate, keyFrameInterval: 2 }), pk = new Packer(W, H), as = new M.AudioSampleSource(lossless ? { codec: voice } : { codec: voice, bitrate: 192000 });
  out.addVideoTrack(vs, { frameRate: fps, maximumPacketCount: N + 30 }); out.addAudioTrack(as, { maximumPacketCount: Math.ceil(total * RATE / 900) + 200 }); await out.start();
  const p = new Painter(media), mix = new Mixer(edit, media, 0), S = Math.round(N / fps * RATE); let heard = 0;
  try {
    for (let i = 0; i < N; i++) {
      if (job.dead) throw new Error('已經取消。'); while (heard < S && heard < (i / fps + 1) * RATE) { const n = Math.min(RATE / 2, S - heard), [l, q] = await mix.block(n), d = new Float32Array(n * 2); d.set(l); d.set(q, n); const s = new M.AudioSample({ data: d, format: 'f32-planar', numberOfChannels: 2, sampleRate: RATE, timestamp: heard / RATE }); await as.add(s); s.close(); heard += n; }
      await p.draw(x, edit, (i + .02) / fps); { const f = new M.VideoSample(pk.pack(canvas), { format: 'I420', codedWidth: W, codedHeight: H, timestamp: i / fps, duration: 1 / fps, colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } }); try { await vs.add(f); } finally { f.close(); } } if (i % 5 === 0) { step((i + 1) / N); await new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); }); }
    }
    step(1); await out.finalize(); return write ? null : new Blob([target.buffer], { type: 'video/mp4' });
  } catch (e) { if (!['finalized', 'canceled'].includes(out.state)) await out.cancel().catch(() => {}); throw e; } finally { mix.close(); await p.busy; p.close(); pk.close(); canvas.width = canvas.height = 1; }
}
async function speech(edit, media, job, step) {      // 只取人聲那一軌，給語音辨識用
  const mix = new Mixer(edit, media, 0, true), total = Math.ceil(totalOf(edit) * RATE / 3) * 3, parts = []; let done = 0; while (done < total) { if (job.dead) { mix.close(); throw new Error('已經取消。'); } const n = Math.min(RATE * 2, total - done), [l, q] = await mix.block(n), o = new Int16Array(n / 3); for (let i = 0, j = 0; j < o.length; i += 3, j++) { let s = 0; for (let k = -1; k < 4; k++) s += (l[lim(i + k, 0, n - 1)] + q[lim(i + k, 0, n - 1)]); o[j] = lim(s / 10, -1, 1) * 32767; } parts.push(o); done += n; step(done / total); }
  mix.close(); const bytes = parts.reduce((a, b) => a + b.byteLength, 0), h = new DataView(new ArrayBuffer(44)), str = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0))); str(0, 'RIFF'); h.setUint32(4, 36 + bytes, true); str(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, 16000, true); h.setUint32(28, 32000, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); str(36, 'data'); h.setUint32(40, bytes, true); return new Blob([h, ...parts], { type: 'audio/wav' });
}
async function strip(m, from, to, n, w, h, stop) {      // 時間軸上的小圖
  const out = []; for (let i = 0; i < n; i++) { if (stop && stop()) return out; const c = mk(w, h), x = c.getContext('2d'), s = m.still ? null : await m.v.getSample(m.t0 + from + (to - from) * (i + .5) / n).catch(() => null), f = m.still || s; if (!f) { out.push(c); continue; } const a = f.displayWidth || f.width, b = f.displayHeight || f.height, k = Math.max(w / a, h / b); if (s) { s.draw(x, (w - a * k) / 2, (h - b * k) / 2, a * k, b * k); s.close(); } else x.drawImage(f, (w - a * k) / 2, (h - b * k) / 2, a * k, b * k); out.push(c); } return out;
}
async function wave(m, per = 20) { const t = new Tape(m), n = Math.round(m.rate / per), out = new Float32Array(Math.ceil(Math.min(m.dur, 3600) * per)); for (let i = 0; i < out.length; i += 40) { const k = Math.min(40, out.length - i), [l, q] = await t.raw(i * n, k * n); for (let j = 0; j < k; j++) { let p = 0; for (let u = j * n; u < (j + 1) * n; u += 4) { const v = Math.abs(l[u]) + Math.abs(q[u]); if (v > p) p = v; } out[i + j] = p / 2; } if (i % 400 === 0) await new Promise((ok) => setTimeout(ok, 0)); } t.close(); return out; }
/* 抓拍子：先算每 10 毫秒的起音強度，找出速度，再用動態規劃把拍子對上去 */
async function beats(m) {
  const t = new Tape(m), R = m.rate, hop = Math.round(R / 100), N = Math.floor(Math.min(m.dur, 900) * 100), on = new Float32Array(N), low = new Float32Array(N); let l1 = 0, l2 = 0, p0 = -9, p1 = -9, p2 = -9; const k1 = 1 - Math.exp(-2 * Math.PI * 160 / R), k2 = 1 - Math.exp(-2 * Math.PI * 2200 / R);
  for (let i = 0; i < N; i += 100) { const c = Math.min(100, N - i), [L, Q] = await t.raw(i * hop, c * hop); for (let j = 0; j < c; j++) { let a = 0, b = 0, h = 0; for (let u = j * hop; u < (j + 1) * hop; u++) { const v = (L[u] + Q[u]) / 2; l1 += (v - l1) * k1; l2 += (v - l2) * k2; a += l1 * l1; const mid = l2 - l1; b += mid * mid; const hi = v - l2; h += hi * hi; } const lg = (x) => Math.log(1e-5 + x / hop), A = lg(a), B = lg(b), H = lg(h); low[i + j] = Math.max(0, A - p0); on[i + j] = low[i + j] * 1.2 + Math.max(0, B - p1) + Math.max(0, H - p2); p0 += (A - p0) * .6; p1 += (B - p1) * .6; p2 += (H - p2) * .6; } if (i % 3000 === 0) await new Promise((ok) => setTimeout(ok, 0)); } t.close(); on[0] = on[1] = low[0] = low[1] = 0;
  const flat = (x) => { const o = new Float32Array(N); let s = 0; const w = 150; for (let i = 0; i < Math.min(w, N); i++) s += x[i]; for (let i = 0; i < N; i++) { if (i + w < N) s += x[i + w]; if (i - w - 1 >= 0) s -= x[i - w - 1]; o[i] = Math.max(0, x[i] - s / (2 * w)); } let q = 0; for (const v of o) q += v * v; q = Math.sqrt(q / N) || 1; return o.map((v) => Math.min(4, v / q)); }, O = flat(on), B1 = flat(low); if (N < 400 || !O.some((v) => v > 1)) return null;
  const ac = (lag) => { let s = 0; for (let i = lag; i < N; i++) s += O[i] * O[i - lag]; return s / (N - lag); }; let best = 0, P = 50; const at = new Float32Array(420); for (let q = 25; q < 420; q++) at[q] = ac(q); for (let q = 33; q <= 100; q += .25) { const g = (v) => { const f = Math.floor(v); return at[f] + (at[f + 1] - at[f]) * (v - f); }, s = (g(q) + .6 * g(q * 2) + .9 * g(q * 3) + .6 * g(q * 4)) * Math.exp(-.5 * (Math.log2(6000 / q / 112) / .75) ** 2); if (s > best) { best = s; P = q; } }
  const D = new Float32Array(N), from = new Int32Array(N).fill(-1); for (let i = 0; i < N; i++) { let b = 0, f = -1; for (let j = Math.max(0, Math.round(i - P * 1.7)); j <= i - P * .6; j++) { const v = D[j] - 90 * Math.log((i - j) / P) ** 2; if (v > b) { b = v; f = j; } } D[i] = O[i] + .5 * (O[i - 1] || 0) + .5 * (O[i + 1] || 0) + b; from[i] = f; } let e = N - 1; for (let i = Math.max(0, N - Math.round(P * 1.2)); i < N; i++) if (D[i] > D[e]) e = i; const out = []; while (e >= 0) { out.unshift(e / 100); e = from[e]; } if (out.length < 6) return null;
  // 大部分歌速度固定：整首用同一個格線去對，比一拍一拍找更準。對不起來（現場演奏、變速）才用上面逐拍的結果
  const mean = (l) => { let v = 0; for (const x of l) v += Math.max(O[x] || 0, O[x + 1] || 0, O[x - 1] || 0); return v / l.length; }, grid = (G, A, o = O) => { let v = 0, c = 0; for (let x = A; x < N - 2; x += G) { const f = Math.floor(x); v += o[f] * (1 - x + f) + o[f + 1] * (x - f); c++; } return v / c; }; let top = -1, G = P, A = 0; const step = Math.min(.05, 1.5 * P / N * 1); for (let q = P * .97; q <= P * 1.03; q += step) for (let a = 0; a < q; a += 1) { const v = grid(q, a); if (v > top) { top = v; G = q; A = a; } }
  for (let d = .5; d > .02; d /= 2) for (const [dg, da] of [[d * G / N, 0], [-d * G / N, 0], [0, d], [0, -d], [d * G / N, -d], [-d * G / N, d]]) { const a = A + da, v = a >= 0 ? grid(G + dg, a) : -1; if (v > top) { top = v; G += dg; A = a; } } const tight = Array.from({ length: Math.floor((N - 2 - A) / G) + 1 }, (_, i) => Math.round(A + i * G)), even = mean(tight) > .72 * mean(out.map((v) => Math.round(v * 100))); let gap = G / 100, first = A / 100; if (first > gap - .03) first -= gap;
  const list = even ? Array.from({ length: Math.floor((m.dur - first) / gap) + 1 }, (_, i) => first + i * gap) : out; let down = 0, w = -1; for (let q = 0; q < 4; q++) { let s = 0, c = 0; for (let i = q; i < list.length; i += 4) { const x = Math.round(list[i] * 100); s += Math.max(B1[x] || 0, B1[x + 1] || 0, B1[x - 1] || 0); c++; } if (s / c > w) { w = s / c; down = q; } }
  return even ? { gap, first, down } : { list: list.map((v) => Math.round(v * 1000) / 1000), down, gap };
}
return { beats, lib, openMedia, lay, lenOf, totalOf, Painter, Player, Mixer, Voice, Tape, render, speech, strip, wave, frameSize, rateFor, SIZES, SUBS, plain, RATE };
})();
