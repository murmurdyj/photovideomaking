'use strict';
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const r1 = (n) => Math.round(n * 10) / 10, r3 = (n) => Math.round(n * 1000) / 1000;
const clock = (s) => { const x = Math.max(0, Math.round(s * 10)), h = Math.floor(x / 36000), m = Math.floor(x / 600) % 60, q = x % 600; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(Math.floor(q / 10)).padStart(2, '0') + '.' + q % 10; };
const size = (n) => n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(n / 1e6)) + ' MB';
let S = null, P = null, tab = 'audio', step = 'set', job = null, peaks = null;

// ---------- 連線 ----------
async function api(path, body) {
  let r;
  try { r = await fetch('/api/' + path, body === undefined ? {} : { method: 'POST', headers: { 'X-App': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) { throw new Error('連不到工具。請確認剛才開啟的黑色視窗還在，沒有的話請重新打開工具。'); }
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || '出了問題，請再試一次。');
  return j;
}
function say(html, keep) { const n = $('#note'); n.innerHTML = html; n.hidden = !html; clearTimeout(say.t); if (html && !keep) say.t = setTimeout(() => { n.hidden = true; }, 6000); }
const oops = (e) => { console.error(e); say(esc(e.message || e)); };
const saver = {}; let waiting = {};
function save(part) { if (!P) return; const id = P.id; waiting = { ...waiting, ...part }; clearTimeout(saver.t); saver.t = setTimeout(() => flush(id), 500); }
function flush(id = P && P.id) { clearTimeout(saver.t); const w = waiting; waiting = {}; return Object.keys(w).length && id ? api('project/' + id, w).catch(oops) : Promise.resolve(); }
const saveSettings = (part) => { Object.assign(S.settings, part); return api('settings', part).catch(oops); };
addEventListener('pagehide', () => { if (P && Object.keys(waiting).length) fetch('/api/project/' + P.id, { method: 'POST', keepalive: true, headers: { 'X-App': '1' }, body: JSON.stringify(waiting) }); });

function watch(view, title) {
  return new Promise((ok, no) => {
    say(''); job = { ...view, title }; render();
    const tick = async () => {
      let j;
      try { j = await api('job/' + view.id); } catch (e) { job = null; no(e); return; }
      if (j.state === 'running') { job = { ...j, title }; drawJob(); setTimeout(tick, 350); return; }
      job = null;
      if (j.state === 'done') ok(j.result); else if (j.state === 'cancelled') no(new Error('已經取消。')); else no(new Error(j.error));
    };
    setTimeout(tick, 250);
  });
}
// 剩餘時間：看最近 90 秒的實際速度，每 3 秒更新一次，數字才不會一直跳。只用在進度平均往前的工作。
let eta = { key: '' };
function timeLeft() {
  if (!['輸出影片', '製作預覽', '複製到工具裡', '下載模型'].includes(job.stage)) return '';
  const now = Date.now(), p = job.progress, key = job.id + job.stage + job.title;
  if (eta.key !== key || p < eta.seen.at(-1)[1] - .1) eta = { key, seen: [[now, p]], text: '正在估算剩餘時間', at: now };
  eta.seen.push([now, p]); while (eta.seen.length > 2 && now - eta.seen[1][0] > 90000) eta.seen.shift();
  if (p >= .995) return '正在存檔';
  const [t0, p0] = eta.seen[0];
  if (now - t0 >= 4000 && p > p0 && now - eta.at >= 3000) { eta.text = '剩下' + span((1 - p) * (now - t0) / (p - p0) / 1000); eta.at = now; }
  return eta.text;
}
function span(s) {
  if (s < 50) return '不到 1 分鐘';
  const m = Math.ceil(s / 60 - .2); if (m < 60) return `約 ${m} 分鐘`;
  const r = Math.round(m / 5) * 5; return `約 ${Math.floor(r / 60)} 小時${r % 60 ? ` ${r % 60} 分鐘` : ''}`;
}
function drawJob() { const b = $('#jobbar'); if (!b || !job) return; const p = Math.round(job.progress * 100); $('i', b).style.width = p + '%'; $('#jobtext').textContent = [job.stage, p + '%', timeLeft()].filter(Boolean).join('　'); $('#jobnote').textContent = job.note || ''; }
const jobView = () => `<main class="center"><div class="panel job"><h1>${esc(job.title)}</h1><div class="bar" id="jobbar"><i style="width:${job.progress * 100}%"></i></div><div class="row between"><p class="soft"><span id="jobtext">${esc(job.stage)}</span><small id="jobnote"></small></p>${job.id === 'up' ? '' : '<button class="b" data-do="cancel">取消</button>'}</div></div></main>`;
// ---------- 檔案 ----------
async function openFiles(files) {
  const f = files[0]; if (!f || job) return;
  try {
    stopSound(); await flush(); const { note } = await api('room?n=' + f.size);
    job = { id: 'up', note, title: '正在放進 ' + f.name, stage: '複製到工具裡', progress: 0 }; render();
    const r = await new Promise((ok, no) => {
      const x = new XMLHttpRequest(); x.open('POST', '/api/upload?name=' + encodeURIComponent(f.name)); x.setRequestHeader('X-App', '1');
      x.upload.onprogress = (e) => { if (job) { job.progress = e.loaded / f.size; drawJob(); } };
      x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) {} x.status === 200 ? ok(j) : no(new Error(j.error || '檔案放不進來。')); };
      x.onerror = () => no(new Error('檔案放不進來。請確認格式是 MP3、WAV、M4A、MP4 或 MOV，而且硬碟空間足夠。')); x.send(f);
    });
    job = null; await openProject(r.id, r.kind === 'video' ? 'color' : 'audio', true);
  } catch (e) { job = null; render(); oops(e); }
}
async function openProject(id, where, fresh) {
  try {
    P = await api('project/' + id); peaks = null; sel = null; hist = []; col = null; preview = null;
    tab = where; await enter();
  } catch (e) { P = null; if (fresh) await api('project/' + id + '/delete', {}).catch(() => {}); S = await api('state'); render(); oops(e); }      // 打不開的新檔案不要留在清單裡佔空間
}
async function enter() {
  if (!P) { render(); return; }
  const part = tab === 'audio' ? 'audio' : tab === 'color' && P.kind === 'video' ? 'video' : null;
  if (part && !P[part]) {
    const id = P.id, r = await api('project/' + id + '/prepare', { part });
    if (r.job) await watch(r.job, part === 'audio' ? '正在找出停頓' : '正在打開影片');
    P = await api('project/' + id);
  }
  if (part === 'audio') { if (!peaks) peaks = new Uint8Array(await (await fetch(`/api/project/${P.id}/file/peaks.bin`)).arrayBuffer()); step = P.lines && P.lines.length ? 'done' : 'set'; }
  render();
}
async function goTab(t) { stopSound(); tab = t; try { await enter(); } catch (e) { P = null; render(); oops(e); } }

// ---------- 停頓 ----------
let sel = null, filter = 'all', auto = true;
const video = () => P.kind === 'video';
function gaps() {
  const T = P.audio.total, half = P.keep / 2;
  return P.audio.gaps.map(([a, b, sound], i) => ({ i, a, b, sound, len: b - a })).filter((g) => g.len > P.min).map((g) => {
    const said = P.dec[g.i], cut = said ? said === 'cut' : !g.sound;
    return { ...g, said, cut, c0: g.a <= 0 ? 0 : g.a + (g.b >= T ? P.keep : half), c1: g.b >= T ? T : g.b - (g.a <= 0 ? P.keep : half) };
  });
}
const cutsOf = (g) => g.filter((x) => x.cut).map((x) => [r3(x.c0), r3(x.c1)]);
const sum = (c) => c.reduce((n, x) => n + x[1] - x[0], 0);
const stale = () => !video() && JSON.stringify(cutsOf(gaps())) !== JSON.stringify((P.cuts || []).map((c) => c.map(r3)));

let ac = null, node = null, playing = '', head = null, headTimer = 0;
function stopSound() { clearInterval(headTimer); if (node) { node.onended = null; try { node.stop(); } catch (e) {} node = null; } playing = ''; head = null; const p = $('#player'); if (!p.paused) p.pause(); }
async function hear(g, join) {
  const name = (join ? 'join' : 'gap') + g.i, was = playing; stopSound(); if (was === name) { drawGap(); return; }
  playing = name; drawGap();
  const from = Math.max(0, g.a - 1), to = Math.min(P.audio.total, g.b + 1), hole = g.c1 - g.c0;
  try {
    ac = ac || new AudioContext(); ac.resume();
    const r = await fetch(`/api/project/${P.id}/clip?a=${from}&b=${to}` + (join ? `&c0=${g.c0}&c1=${g.c1}` : '')); if (!r.ok) throw new Error((await r.json()).error);
    const buf = await ac.decodeAudioData(await r.arrayBuffer()); if (playing !== name) return;
    node = ac.createBufferSource(); node.buffer = buf; node.connect(ac.destination); const t0 = ac.currentTime; node.start();
    node.onended = () => { stopSound(); drawGap(); };
    headTimer = setInterval(() => { const t = from + ac.currentTime - t0; head = join && t > g.c0 ? t + hole : t; drawZoom(g); }, 40);
  } catch (e) { stopSound(); drawGap(); oops(e); }
}
function choose(i, play) { sel = i; const g = gaps().find((x) => x.i === i); drawGap(); if (play && g) hear(g); const b = $(`#gaps [data-i="${i}"]`); if (b) b.scrollIntoView({ block: 'nearest' }); }
function shown(gs) { return filter === 'sound' ? gs.filter((g) => g.sound) : filter === 'todo' ? gs.filter((g) => !g.said) : gs; }
function decide(what) {
  const g = gaps().find((x) => x.i === sel); if (!g) return;
  const list = shown(gaps()); P.dec[g.i] = what; save({ dec: P.dec });
  const next = list.find((x) => x.i > g.i && !P.dec[x.i]) || list.find((x) => !P.dec[x.i]);
  stopSound(); drawSet(); if (next) choose(next.i, auto); else say('這一輪都確認完了。');
}
const cx = (id) => { const c = $(id); if (!c) return null; const k = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight; c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k); return [x, w, h]; };
function level(a, b) { let m = 0; for (let i = Math.max(0, Math.floor(a * 50)), e = Math.min(peaks.length, Math.max(i + 1, Math.ceil(b * 50))); i < e; i++) m = Math.max(m, peaks[i]); return m / 255; }
const PINE = '#5ce1e6', CORAL = '#f28db2', KEEPBG = '#1d3a47', CUTBG = '#3f2740', INK = '#e6e9f2';
function drawWave() {
  const q = cx('#wave'); if (!q) return; const [x, w, h] = q, T = P.audio.total, gs = gaps(), n = Math.floor(w / 4), inCut = (t) => gs.some((g) => g.cut && t > g.c0 && t < g.c1);
  for (const g of gs) { const l = g.c0 / T * w, r = Math.max(3, (g.c1 - g.c0) / T * w); x.beginPath(); x.roundRect(l, 0, r, h, Math.min(6, r / 2)); if (g.cut) { x.fillStyle = CUTBG; x.fill(); } else { x.fillStyle = KEEPBG; x.fill(); } }
  for (let i = 0; i < n; i++) { const v = Math.max(2, level(i / n * T, (i + 1) / n * T) * h * .8); x.fillStyle = inCut((i + .5) / n * T) ? CORAL : PINE; x.beginPath(); x.roundRect(i * 4, (h - v) / 2, 2.6, v, 1.3); x.fill(); }
  const g = gs.find((v) => v.i === sel); if (g) { x.strokeStyle = INK; x.lineWidth = 2; x.beginPath(); x.roundRect(g.c0 / T * w - 1, 1, Math.max(5, (g.c1 - g.c0) / T * w + 2), h - 2, 6); x.stroke(); }
}
function drawZoom(g) {
  const q = cx('#zoom'); if (!q) return; const [x, w, h] = q, a = Math.max(0, g.a - 1), b = Math.min(P.audio.total, g.b + 1), X = (t) => (t - a) / (b - a) * w;
  x.fillStyle = g.cut ? CUTBG : KEEPBG; x.beginPath(); x.roundRect(X(g.c0), 8, X(g.c1) - X(g.c0), h - 16, 10); x.fill();
  const n = Math.floor(w / 6); for (let i = 0; i < n; i++) { const t = a + (i + .5) / n * (b - a), v = Math.max(3, level(a + i / n * (b - a), a + (i + 1) / n * (b - a)) * h * .74); x.fillStyle = t > g.c0 && t < g.c1 && g.cut ? CORAL : PINE; x.beginPath(); x.roundRect(i * 6 + 1, (h - v) / 2, 3.6, v, 1.8); x.fill(); }
  if (head !== null) { x.fillStyle = INK; x.fillRect(Math.min(w - 2, X(head)), 0, 2, h); }
}
function drawGap() {
  if (!$('#zoom')) return; const gs = gaps(), g = gs.find((x) => x.i === sel); drawWave();
  $$('#gaps [data-i]').forEach((b) => b.classList.toggle('on', Number(b.dataset.i) === sel));
  $('#review').hidden = !g; if (!g) return; const icon = (on) => on ? I.stop : I.play;
  $('#gt').innerHTML = `${clock(g.a)}<span>停 ${g.len.toFixed(1)} 秒</span>`;
  $('#gn').innerHTML = g.sound ? '<b>裡面有其他聲音</b>，可能是笑聲、嘆氣或很小聲的話，所以先幫你保留。' : '沒有偵測到其他聲音。';
  $('#h1').innerHTML = icon(playing === 'gap' + g.i) + '這段空秒'; $('#h2').innerHTML = icon(playing === 'join' + g.i) + '剪完接起來';
  $('[data-do=cut]').classList.toggle('on', g.said === 'cut'); $('[data-do=keep]').classList.toggle('on', g.said === 'keep'); drawZoom(g);
}
function drawSet() {
  if (!$('#gaps')) return; const gs = gaps(), cut = gs.filter((g) => g.cut), left = gs.filter((g) => !g.said).length, list = shown(gs);
  if (!gs.some((g) => g.i === sel)) sel = (gs.find((g) => g.sound && !g.said) || gs[0] || {}).i ?? null;
  $('#tot').innerHTML = `${clock(P.audio.total)} 剪成 <b>${clock(P.audio.total - sum(cutsOf(gs)))}</b>`;
  $('#cnt').textContent = `${gs.length - left} / ${gs.length} 已確認`; $('#cbar').style.width = (gs.length ? (gs.length - left) / gs.length * 100 : 100) + '%';
  $('#gaps').innerHTML = list.map((g) => `<button data-do="gap" data-i="${g.i}"><b>${clock(g.a)}</b><span>${g.len.toFixed(1)} 秒${g.sound ? '<em>有聲音</em>' : ''}</span><i class="${g.cut ? 'cut' : 'keep'} ${g.said ? 'sure' : ''}">${g.cut ? '剪掉' : '保留'}</i></button>`).join('') || '<p class="empty">這裡沒有停頓。</p>';
  $$('[data-f]').forEach((b) => b.classList.toggle('on', b.dataset.f === filter));
  $$('[data-p]').forEach((b) => { const [m, k] = b.dataset.p.split(',').map(Number); b.classList.toggle('on', m === P.min && k === P.keep); });
  $('#mt').textContent = P.min.toFixed(1) + ' 秒'; $('#kt').textContent = P.keep.toFixed(1) + ' 秒'; $('#mr').value = P.min; $('#kr').value = P.keep;
  if (model()) $('#go').textContent = cut.length ? `剪掉 ${cut.length} 段，產生字幕` : '產生字幕';
  const quiet = gs.filter((g) => !g.sound && !g.said).length; $('#bulk').hidden = !quiet; $('#bulk').textContent = `其餘 ${quiet} 段安靜的，全部剪掉`; drawGap();
}
const startBox = () => {
  const ready = S.models.filter((m) => m.ready), on = S.settings.dict.filter((d) => d.on);
  return `${ready.length ? '' : `<div class="notice"><b>先下載語音辨識模型</b><p>只要下載一次，之後斷網也能用。</p>${modelButtons()}</div>`}
  <label class="set"><span>一句字幕最多<strong id="limt">${S.settings.limit} 字</strong></span><input type="range" id="lim" min="10" max="24" value="${S.settings.limit}"></label>
  ${ready.length > 1 ? `<div class="set"><span>辨識方式</span><div class="seg">${ready.map((m) => `<button class="${m.name === model() ? 'on' : ''}" data-do="model" data-m="${m.name}">${m.label}</button>`).join('')}</div></div>` : ''}
  <div class="set"><span>套用詞庫<strong>${on.length} 個詞</strong></span><p class="soft clip">${esc(on.map((d) => d.word).join('、')) || '還沒有詞'}</p><button class="link" data-do="tab" data-t="dict">編輯詞庫</button></div>`;
};
const model = () => (S.models.find((m) => m.ready && m.name === S.settings.model) || S.models.find((m) => m.ready) || {}).name;
const modelButtons = () => S.models.filter((m) => !m.ready).map((m, i) => `<div class="row"><button class="b ${i ? '' : 'main'}" data-do="fetch" data-m="${m.name}">下載「${m.label}」</button><span class="soft">${m.note}</span></div>`).join('');
const setView = () => video() ? `<main class="center"><div class="panel form"><h1>做這支影片的字幕</h1><p class="soft">影片不會被剪，只會產生逐字稿和 SRT，時間對得上原本的畫面。</p>${startBox()}</div></main>` : `<main class="work"><section class="pane"><div class="panel"><div class="row between"><div class="key"><i class="keep"></i>留下<i class="cut"></i>剪掉，後面自動往前接</div><div id="tot"></div></div><canvas id="wave" role="img" aria-label="整個檔案的波形，點一段停頓就能聽"></canvas></div>
<div class="panel" id="review"><h1 id="gt"></h1><p class="soft" id="gn"></p><canvas id="zoom" role="img" aria-label="這段停頓的波形"></canvas>
<div class="judge"><div class="row"><span class="soft">先聽</span><button class="b" id="h1" data-do="hear"></button><button class="b" id="h2" data-do="join"></button></div><div class="row"><button class="b yes" data-do="keep">保留<kbd>K</kbd></button><button class="b no" data-do="cut">剪掉<kbd>X</kbd></button></div></div>
<div class="row between foot"><label class="check"><input type="checkbox" id="auto" ${auto ? 'checked' : ''}>決定後自動播下一段</label><span class="soft keys"><kbd>空白鍵</kbd>播放<kbd>J</kbd>聽接點<kbd>↑</kbd><kbd>↓</kbd>換段</span></div></div></section>
<aside class="side"><div class="seg top">${sideTabs([['list', '停頓'], ['opt', '設定']])}</div>
<div data-side="list" class="fill"><div class="row between"><strong id="cnt"></strong><div class="chips"><button data-do="filter" data-f="all">全部</button><button data-do="filter" data-f="sound">有聲音</button><button data-do="filter" data-f="todo">沒確認</button></div></div><div class="bar thin"><i id="cbar"></i></div><div id="gaps"></div><button class="b" id="bulk" data-do="bulk"></button></div>
<div data-side="opt" class="scroll" hidden><div class="set"><span>剪得多緊</span><div class="seg"><button data-do="preset" data-p="1.2,0.5">自然</button><button data-do="preset" data-p="0.8,0.3">標準</button><button data-do="preset" data-p="0.6,0.2">緊湊</button></div></div>
<label class="set"><span>停頓超過多久才剪<strong id="mt"></strong></span><input type="range" id="mr" min="0.6" max="3" step="0.1"></label><label class="set"><span>剪完留多長<strong id="kt"></strong></span><input type="range" id="kr" min="0.1" max="0.5" step="0.1"></label><hr>${startBox()}</div></aside></main>`;
async function process() {
  stopSound(); await flush();
  if (P.lines && P.lines.length && !confirm('會重新產生字幕，之前改過的字會不見。要繼續嗎？')) return;
  try {
    const id = P.id; const r = await watch(await api('project/' + id + '/process', { cuts: video() ? [] : cutsOf(gaps()), model: model(), limit: S.settings.limit }), '正在產生字幕');
    P = await api('project/' + id); step = 'done'; hist = []; render(); if (!r.lines.length) say('沒有辨識到任何話，請確認檔案裡有清楚的人聲。');
  } catch (e) { P = await api('project/' + P.id).catch(() => P); step = 'set'; render(); oops(e); }
}

// ---------- 字幕 ----------
let hist = [], now = -1, only = null, nextId = 1e6;
const mark = () => { hist.push(JSON.stringify(P.lines)); if (hist.length > 60) hist.shift(); const u = $('#undo'); if (u) u.disabled = false; };
// 閱讀速度每秒 9 字、一句最長 7 秒：Netflix 繁體中文字幕規範
const pace = (l) => { const n = [...l.text.replace(/\s/g, '')].reduce((c, x) => c + (x > '\u2e80' ? 1 : .5), 0), t = l.b - l.a; return n / t > 9 ? '這句太快，觀眾可能來不及看，可以刪字或跟前後句合併' : t > 7 ? '這句停留超過 7 秒，可以拆成兩句' : ''; };
const lineHtml = (l, i) => `<li class="line ${l.low ? 'low' : ''} ${l.auto ? 'auto' : ''}" data-id="${l.id}"><button class="t" data-do="play" aria-label="聽第 ${i + 1} 句">${clock(l.a)}</button><input type="text" value="${esc(l.text)}" aria-label="第 ${i + 1} 句字幕"><div class="tools"><button data-do="split" title="從游標處拆開" aria-label="拆開">${I.split}</button><button data-do="merge" title="併下一句" aria-label="併下一句" ${i === P.lines.length - 1 ? 'disabled' : ''}>${I.merge}</button></div>${l.low ? '<div class="n"><b>不太確定</b>，請聽一下<button class="link" data-do="fine">沒有錯</button></div>' : l.auto ? `<div class="n">詞庫改的：${esc(l.auto)}</div>` : pace(l) ? `<div class="n">${pace(l)}</div>` : ''}</li>`;
const doneView = () => `<main class="work"><section class="pane"><div class="panel tall">${stale() ? `<div class="notice row between"><span>你改過要剪的空秒，這裡還是上一次的字幕。</span><button class="b" data-do="process" ${model() ? '' : 'disabled'}>重新產生</button></div>` : ''}<div class="row between head"><button class="b main" id="pl" data-do="playall">從頭播放</button><span class="soft" id="flag"></span><button class="b" id="undo" data-do="undo" ${hist.length ? '' : 'disabled'}>復原</button></div><ol id="lines"></ol></div></section>
<aside class="side"><div class="scroll"><h2>編輯方式</h2><dl class="how"><dt>點時間</dt><dd>聽那一句</dd><dt><kbd>Enter</kbd></dt><dd>從游標處拆成兩句</dd><dt><kbd>Backspace</kbd></dt><dd>在最前面按，併到上一句</dd></dl><hr>
<label class="set"><span>片頭長度</span><p class="soft">之後會加片頭的話填秒數，SRT 會整段往後移。</p><div class="row"><input type="number" id="intro" min="0" max="36000" step="0.1" value="${Number(P.intro) || 0}">秒</div></label><hr><p class="soft">改完詞庫或字數，可以回到「${video() ? '設定' : '確認空秒'}」重新產生。</p></div></aside></main>`;
function drawLines() { const el = $('#lines'); if (!el) return; el.innerHTML = P.lines.map(lineHtml).join(''); now = -1; flags(); }
function flags() { const n = P.lines.filter((l) => l.low).length; $('#flag').textContent = n ? `有 ${n} 句不太確定` : ''; }
const lineOf = (el) => { const id = Number(el.closest('.line').dataset.id); return P.lines.findIndex((l) => l.id === id); };
function changed(focus, pos) { save({ lines: P.lines }); drawLines(); if (focus !== undefined) { const i = $(`.line[data-id="${focus}"] input`); if (i) { i.focus({ preventScroll: true }); i.closest('.line').scrollIntoView({ block: 'nearest' }); if (pos !== undefined) i.setSelectionRange(pos, pos); } } }
function split(i, pos) {
  const l = P.lines[i], t = l.text, k = pos > 0 && pos < t.length ? pos : Math.ceil(t.length / 2); if (t.length < 2) return; mark();
  const m = r3(l.a + (l.b - l.a) * k / t.length), n = { id: nextId++, a: m, b: l.b, text: t.slice(k).trim(), low: false, auto: '' };
  P.lines.splice(i, 1, { ...l, b: m, text: t.slice(0, k).trim(), low: false, auto: '' }, n); changed(n.id, 0);
}
function merge(i) { const l = P.lines[i], n = P.lines[i + 1]; if (!n) return; mark(); P.lines.splice(i, 2, { ...l, b: n.b, text: l.text + n.text, low: l.low || n.low, auto: '' }); changed(l.id, l.text.length); }
let was = '';
function learn(i, before, after) {
  let a = 0; while (a < before.length && a < after.length && before[a] === after[a]) a++;
  let b = 0; while (b < before.length - a && b < after.length - a && before[before.length - 1 - b] === after[after.length - 1 - b]) b++;
  let x = before.slice(a, before.length - b), y = after.slice(a, after.length - b); if (!x || !y || x.length > 10 || y.length > 10) return;
  if (x.length < 2 || y.length < 2) { const s = a ? 1 : 0, e = b ? 1 : 0; x = before.slice(a - s, before.length - b + e); y = after.slice(a - s, after.length - b + e); }
  if (x.length < 2 || S.settings.dict.some((d) => d.word === y && d.heard.split(/[、,，\s]+/).includes(x))) return;
  say(`<div class="row">把 <input type="text" id="lx" aria-label="聽成" value="${esc(x)}"> 都改成 <input type="text" id="ly" aria-label="正確寫法" value="${esc(y)}"> <button class="b" data-do="learn">記進詞庫</button><button class="b" data-do="hush">不用</button></div>`, true);
}
function remember() {
  const x = $('#lx').value.trim(), y = $('#ly').value.trim(); if (x.length < 2 || !y) { say('「聽成」至少要兩個字，免得改到別的地方。'); return; }
  const dict = S.settings.dict.map((d) => ({ ...d })), d = dict.find((e) => e.word === y); if (d) d.heard = [d.heard, x].filter(Boolean).join('、'); else dict.unshift({ id: 'w' + Date.now(), word: y, heard: x, on: true }); saveSettings({ dict });
  const hit = P.lines.filter((l) => l.text.includes(x)); if (hit.length) { mark(); hit.forEach((l) => { l.text = l.text.split(x).join(y); }); changed(); }
  say('已經記進詞庫' + (hit.length ? `，這份字幕裡的另外 ${hit.length} 句也改好了。` : '。'));
}
const player = $('#player');
function playFrom(t, end) { stopSound(); const src = `/api/project/${P.id}/file/${P.cut}`; if (!player.src.endsWith(src)) player.src = src; only = end; const go = () => { player.currentTime = t; player.play().catch(oops); }; if (player.readyState >= 1) go(); else player.addEventListener('loadedmetadata', go, { once: true }); }
function followPlay() {
  const pl = $('#pl'); if (pl) pl.textContent = player.paused ? (now > 0 ? '繼續播放' : '從頭播放') : '暫停';
  if (!P || !P.lines || !$('#lines')) return; const t = player.currentTime; if (only && t >= only) { only = null; player.pause(); }
  const i = player.paused ? -1 : P.lines.findIndex((l) => t >= l.a - .02 && t < l.b); $$('.line.play').forEach((e) => e.classList.remove('play'));
  if (i >= 0) { const el = $(`.line[data-id="${P.lines[i].id}"]`); if (el) { el.classList.add('play'); if (i !== now && !only) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } now = i; }
  if (!player.paused) requestAnimationFrame(followPlay);
}
player.onplay = followPlay; player.onpause = followPlay;
async function out(what) {
  try { await flush(); const r = await api(`project/${P.id}/export`, { what, lines: P.lines, intro: Number($('#intro').value) || 0 }); let name = r.name; if (r.job) { name = (await watch(r.job, '正在輸出音檔')).name; render(); } saved(name); } catch (e) { render(); oops(e); }
}
const saved = (name) => say(`<div class="row">已存成「${esc(name)}」<button class="b" data-do="open">打開輸出資料夾</button></div>`);

// ---------- 詞庫 ----------
const dictView = () => `<main class="page"><h1>先教它你常講的詞</h1><p class="soft lead">辨識時會先參考排在前面的詞。如果還是聽錯，會照「常被聽成」自動換成正確寫法。</p>
<form id="add" class="panel addword"><label><strong>正確寫法</strong><input type="text" id="nw" placeholder="可以貼很多個，用頓號隔開"></label><label><strong>常被聽成</strong><input type="text" id="nh" placeholder="不知道可以空著"></label><button class="b main">加進詞庫</button></form>
<ul class="panel words">${S.settings.dict.map((d) => `<li class="item" data-w="${esc(d.id)}"><label class="check"><input type="checkbox" data-on ${d.on ? 'checked' : ''}><b>${esc(d.word)}</b></label><input type="text" data-heard aria-label="${esc(d.word)} 常被聽成" placeholder="常被聽成⋯⋯" value="${esc(d.heard)}"><button class="icon" data-do="unword" aria-label="刪除 ${esc(d.word)}" title="刪除">${I.bin}</button></li>`).join('') || '<li class="empty">詞庫還是空的。</li>'}</ul></main>`;
// ---------- 調色 ----------
let col = null, undo = [], ch = 'm', dot = -1, drag = -1, compare = false, preview = null, lut = null, cubes = {}, dirty = true, lastKey = '', lastAt = 0, small = null, thumbSrc = null;
const COL = { m: '#eef2ef', r: '#ff7a68', g: '#5fd09a', b: '#7ea6ff' };
const SL = [['ev', '曝光'], ['con', '對比'], ['hi', '亮部'], ['sh', '暗部'], ['sat', '飽和度'], ['temp', '色溫'], ['tint', '色調']];
const lookBox = () => `<div class="chips" id="lookgroups"></div><div class="looks" id="looks"></div><label class="set"><span>濾鏡強度<strong id="mixt"></strong></span><input type="range" id="mix" min="0" max="100"></label><div class="row two"><button class="b" data-do="cube">匯入 LUT</button><button class="b" data-do="style">存成我的風格</button></div>`;
const curveBox = () => `<div class="seg">${[['m', '全部'], ['r', '紅'], ['g', '綠'], ['b', '藍']].map(([k, t]) => `<button data-do="ch" data-c="${k}"><i style="background:${COL[k]}"></i>${t}</button>`).join('')}</div>
<svg id="curve" viewBox="-12 -12 280 280" role="img" aria-label="曲線，左邊是暗部，右邊是亮部"><path id="hist" fill="#3a3f52"/><path d="M64 0V256M128 0V256M192 0V256M0 64H256M0 128H256M0 192H256" stroke="#2b2f3e" fill="none"/><path d="M0 256L256 0" stroke="#565d76" stroke-dasharray="3 5"/><path id="cv" stroke-width="2.5" fill="none"/><g id="dots"></g></svg><div class="row between soft ends"><span>暗部</span><span>亮部</span></div>
<div class="grid2"><button class="b" data-do="shape" data-n="s">加強對比</button><button class="b" data-do="shape" data-n="up">提亮</button><button class="b" data-do="shape" data-n="fade">褪黑</button><button class="b" data-do="shape" data-n="line">曲線還原</button></div><p class="soft dothint">點線上加控制點，拖曳調整。</p><button class="link" id="deldot" data-do="deldot">刪掉選到的點</button>`;
const tuneBox = () => SL.map(([k, t]) => `<label class="sl"><span>${t}</span><input type="range" min="-100" max="100" data-k="${k}"><strong></strong></label>`).join('');
let colHost = null;      // 照片編輯借用同一套濾鏡和曲線時，改動交給它處理
const colorView = () => `<main class="work"><section class="pane">${P.video.hdr ? '<p class="notice">這是 HDR 影片。工具會先轉成一般色彩再調色，輸出的也是一般色彩。</p>' : ''}<div class="stage grow"><div class="fit"><canvas id="view" role="img" aria-label="調色預覽"></canvas><span id="c1" hidden>原本</span><span id="c2" hidden>調色後</span></div></div>
<div class="panel transport"><button class="b main" id="vp" data-do="vplay">播放</button><input type="range" id="seek" min="0" max="1000" value="0" aria-label="影片位置"><button class="b" id="mute" data-do="mute">開聲音</button><button class="b" id="cmp" data-do="compare">左右對照</button></div></section>
<aside class="side"><div class="seg top">${sideTabs([['look', '濾鏡'], ['curve', '曲線'], ['tune', '調整']])}</div>
<div data-side="look" class="fill">${lookBox()}</div>
<div data-side="curve" class="scroll" hidden>${curveBox()}</div>
<div data-side="tune" class="scroll" hidden><button class="b wide" data-do="autoc">自動校正</button>${tuneBox()}</div>
<div class="row two foot"><button class="b" id="cundo" data-do="cundo">復原</button><button class="b" data-do="creset">全部重設</button></div></aside></main>`;
const SHAPES = { s: [[0, 0], [.25, .17], [.75, .84], [1, 1]], up: [[0, 0], [.45, .58], [1, 1]], fade: [[0, .1], [.3, .3], [1, .95]], line: LINE };
function tweak(key, part) { if (colHost) { colHost(key, part); return; } const t = Date.now(); if (key !== lastKey || t - lastAt > 700) { undo.push(col); if (undo.length > 60) undo.shift(); } lastKey = key; lastAt = t; col = { ...col, ...part }; dirty = true; save({ color: col }); drawColor(); }
const setPts = (p, key) => tweak(key, { curves: { ...col.curves, [ch]: p } });
async function needCube(id) { if (LOOKS.some((l) => l[0] === id) || cubes[id]) return; const r = await fetch('/api/lut/' + id); const c = r.ok && parseCube(await r.text()); if (c) cubes[id] = c; else throw new Error('這個 LUT 讀不到了，請重新匯入。'); }
const looks = () => [...LOOKS.map((l) => ({ id: l[0], label: l[1], color: { look: l[0] } })), ...S.settings.styles];
const isOn = (k) => k.color.curves ? JSON.stringify(k.color) === JSON.stringify(col) : col.look === k.id;
function drawColor() {
  if (!$('#view') && !$('#pview') && !$('#vview')) return; const pts = col.curves[ch];
  $$('[data-k]').forEach((i) => { i.value = col[i.dataset.k]; i.nextElementSibling.textContent = col[i.dataset.k]; });
  if ($('#mix')) { $('#mix').value = col.mix; $('#mixt').textContent = col.mix + '%'; } $$('.looks .k').forEach((b) => b.classList.toggle('on', isOn(looks()[b.dataset.n])));
  if ($('#view')) { $('#cundo').disabled = !undo.length; $('#cmp').classList.toggle('on', compare); $('#c1').hidden = $('#c2').hidden = !compare; } if (!$('#curve')) return;
  $$('[data-c]').forEach((b) => b.classList.toggle('on', b.dataset.c === ch));
  const t = curveTable(pts), d = []; for (let i = 0; i <= 64; i++) d.push((i * 4) + ' ' + (256 - t[i * 16] * 256).toFixed(1)); $('#cv').setAttribute('d', 'M' + d.join('L')); $('#cv').setAttribute('stroke', COL[ch]);
  $('#dots').innerHTML = pts.map((p, i) => `<circle cx="${p[0] * 256}" cy="${256 - p[1] * 256}" r="${i === dot ? 8 : 6}" fill="${i === dot ? '#ffffff' : COL[ch]}" stroke="#16171b" stroke-width="2"/>`).join(''); $('#deldot').disabled = dot < 1 || dot >= pts.length - 1;
}
let lookGroup = '全部';
const groupOf = (i) => { let g = ''; for (let k = 0; k <= i && k < LOOKS.length; k++) g = GROUPS[LOOKS[k][0]] || g; return i >= LOOKS.length ? '我的' : g; };
function drawLooks() {
  const el = $('#looks'); if (!el) return; const all = looks(), names = ['全部', ...Object.values(GROUPS), ...(all.length > LOOKS.length ? ['我的'] : [])]; if (!names.includes(lookGroup)) lookGroup = '全部';
  $('#lookgroups').innerHTML = names.map((n) => `<button data-do="lookgroup" data-v="${n}" class="${n === lookGroup ? 'on' : ''}">${n}</button>`).join('');
  el.innerHTML = all.map((k, i) => lookGroup !== '全部' && groupOf(i) !== lookGroup ? '' : `<div><button class="k" data-do="look" data-n="${i}"><canvas width="144" height="81"></canvas><span>${esc(k.label)}</span></button>${i >= LOOKS.length ? `<button class="x" data-do="unstyle" data-n="${i}" aria-label="刪除 ${esc(k.label)}">✕</button>` : ''}</div>`).join('');
  if (thumbSrc) $$('.looks .k').forEach(async (b) => { const k = all[b.dataset.n]; try { await needCube(k.color.look); } catch (e) { return; } const im = new ImageData(new Uint8ClampedArray(thumbSrc.data), 144, 81), T = bake({ ...FRESH, ...k.color }, cubes), o = [0, 0, 0], a = im.data; for (let j = 0; j < a.length; j += 4) { o[0] = a[j] / 255; o[1] = a[j + 1] / 255; o[2] = a[j + 2] / 255; lookup(T, o); a[j] = o[0] * 255; a[j + 1] = o[1] * 255; a[j + 2] = o[2] * 255; } $('canvas', b).getContext('2d').putImageData(im, 0, 0); });
  drawColor();
}
const film = document.createElement('video'); film.muted = true; film.playsInline = true; film.preload = 'auto'; film.loop = true;
function startColor() {
  col = { ...FRESH, ...(P.color || {}) }; undo = []; dot = -1; thumbSrc = null; dirty = true;
  const cv = $('#view'); try { preview = new Preview(cv); } catch (e) { console.error(e); $('.stage').innerHTML = '<p class="empty">這個瀏覽器沒辦法顯示調色預覽，請改用 Chrome 或 Edge。</p>'; return; }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); say('畫面預覽中斷了，請重新整理這一頁。', true); });
  film.src = `/api/project/${P.id}/file/${P.video.media}`; film.onerror = () => { if (film.getAttribute('src')) say('影片播不出來，請把檔案轉成 MP4 再試。', true); };
  film.onloadeddata = () => { film.currentTime = Math.min(1, (film.duration || 1) / 3); }; film.onseeked = () => { dirty = true; const k = $('#seek'); if (k && document.activeElement !== k) k.value = film.currentTime / film.duration * 1000; if (!thumbSrc) grab(); };
  needCube(col.look).then(() => { dirty = true; }).catch((e) => { col.look = 'none'; dirty = true; oops(e); });
  drawLooks(); cancelAnimationFrame(startColor.f); loop();
}
function frame(w, h, fit) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), W = film.videoWidth, H = film.videoHeight, k = Math.max(w / W, h / H); if (fit) g.drawImage(film, (w - W * k) / 2, (h - H * k) / 2, W * k, H * k); else g.drawImage(film, 0, 0, w, h); return g.getImageData(0, 0, w, h); }
function grab() { if (film.videoWidth) { thumbSrc = frame(144, 81, true); drawLooks(); } }
let histAt = 0, bakedFor = '';
function loop() {
  if (!$('#view') || !preview) { film.pause(); return; } startColor.f = requestAnimationFrame(loop);
  if (dirty || !film.paused) {
    const key = JSON.stringify(col) + Boolean(cubes[col.look]); if (key !== bakedFor || !lut || preview.lut !== lut) { lut = bake(col, cubes); preview.setLut(lut); preview.lut = lut; bakedFor = key; }
    if (preview.draw(film, compare)) { dirty = false; const t = performance.now(); if (t - histAt > 150) { histAt = t; drawHist(); } else setTimeout(() => { if (performance.now() - histAt > 150 && $('#hist')) { histAt = performance.now(); drawHist(); } }, 200); }
  }
  if (!film.paused && film.duration) $('#seek').value = film.currentTime / film.duration * 1000; $('#vp').textContent = film.paused ? '播放' : '暫停';
}
function drawHist() {
  if (film.videoWidth && lut) histOf(frame(128, 72).data, lut);
}
function histOf(d, lut) {
  if (!$('#hist')) return; const bins = new Array(64).fill(0), o = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) { o[0] = d[i] / 255; o[1] = d[i + 1] / 255; o[2] = d[i + 2] / 255; lookup(lut, o); bins[Math.min(63, Math.floor(clamp1(ch === 'm' ? lum(o[0], o[1], o[2]) : o['rgb'.indexOf(ch)]) * 64))]++; }
  const top = [...bins].sort((a, b) => b - a)[2] || 1; $('#hist').setAttribute('d', 'M0 256' + bins.map((v, i) => 'L' + (i * 256 / 63).toFixed(1) + ' ' + (256 - Math.min(1, v / top) * 200).toFixed(1)).join('') + 'L256 256Z');
}
const spot = (e) => { const r = $('#curve').getBoundingClientRect(); return [clamp1(((e.clientX - r.left) / r.width * 280 - 12) / 256), clamp1(1 - ((e.clientY - r.top) / r.height * 280 - 12) / 256)]; };      // 四周留 12 的邊，角落的點才抓得到
let dragKey = '';
document.addEventListener('pointerdown', (e) => { const c = e.target.closest && e.target.closest('#curve'); if (!c) return; e.preventDefault(); const p = spot(e), pts = col.curves[ch]; const far = pts.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1])), near = Math.min(...far); let i = near < (e.pointerType === 'touch' ? Math.min(.12, 26 / c.getBoundingClientRect().width) : .06) ? far.indexOf(near) : -1; dragKey = 'd' + Date.now(); if (i < 0) { i = pts.findIndex((q) => q[0] > p[0]); if (i < 0) i = pts.length; setPts([...pts.slice(0, i), p, ...pts.slice(i)], dragKey); } drag = dot = i; drawColor(); });
document.addEventListener('pointermove', (e) => { if (drag < 0 || !$('#curve')) return; const pts = col.curves[ch], p = spot(e); lastAt = Date.now(); const x = Math.min(drag < pts.length - 1 ? pts[drag + 1][0] - .02 : 1, Math.max(drag ? pts[drag - 1][0] + .02 : 0, p[0])); setPts(pts.map((q, j) => j === drag ? [x, p[1]] : q), dragKey); });
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { drag = -1; });
async function addCube(f) {
  const text = await f.text(), c = parseCube(text); if (!c) { say('讀不懂這個檔案，請確認是 3D LUT 的 .cube 檔。'); return; }
  const { id } = await api('lut', { text }); cubes[id] = c; await saveSettings({ styles: [...S.settings.styles, { id, label: f.name.replace(/\.cube$/i, '').slice(0, 40), color: { look: id } }] }); tweak('look' + id, { look: id, mix: 100 }); drawLooks();
}

// ---------- 畫面 ----------
const homeView = () => `<main class="page"><div id="drop"><svg class="wave" viewBox="0 0 520 96" aria-hidden="true">${[...Array(65)].map((_, i) => { const cut = i > 20 && i < 29 || i > 45 && i < 51, v = cut ? 5 : 16 + 66 * Math.abs(Math.sin(i * 1.9) * .6 + Math.sin(i * .47) * .4); return `<rect x="${i * 8}" y="${48 - v / 2}" width="5" height="${v}" rx="2.5" fill="${cut ? CORAL : PINE}"/>`; }).join('')}</svg><h1>${tab === 'color' ? '把要調色的影片拖進來' : '把錄音或影片拖進來'}</h1><button class="b main big" data-do="pick">選擇檔案</button><p class="soft">${tab === 'color' ? 'MP4、MOV' : 'MP3、WAV、M4A、MP4、MOV。Podcast 請放還沒加配樂的版本'}</p></div>
${S.models.some((m) => m.ready) ? '' : `<div class="panel"><h2>第一次使用，先下載語音辨識模型</h2><p class="soft">只要下載一次，之後斷網也能用。只調色或做字卡可以跳過。</p>${modelButtons()}</div>`}
${S.projects.length ? `<h2>最近的檔案</h2><ul class="panel words">${S.projects.map((p) => `<li class="item"><span class="file">${p.kind === 'video' ? I.color : I.audio}<span><b>${esc(p.name)}</b><small>${new Date(p.at * 1000).toLocaleDateString('zh-TW')}，佔 ${size(p.size)}${p.lines ? '，已有字幕' : ''}</small></span></span>${p.kind === 'video' ? `<button class="b" data-do="openp" data-id="${p.id}" data-t="color">調色</button>` : ''}<button class="b" data-do="openp" data-id="${p.id}" data-t="audio">${p.kind === 'video' ? '做字幕' : '打開'}</button><button class="icon" data-do="delp" data-id="${p.id}" aria-label="刪除 ${esc(p.name)}" title="刪除">${I.bin}</button></li>`).join('')}</ul>` : ''}
${S.mac ? `<div class="panel"><h2>做成 App 圖示</h2><p class="soft">之後點圖示就能打開，不會再跳出文字視窗。圖示會放在工具的資料夾裡。</p><button class="b" data-do="mkapp">做一個 App 圖示</button></div>` : ''}</main>`;
const svg = (d) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  movie: svg('<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3.500 9L3 5.500l17-2.500.5 3.500zM8 4.800l2.500 3M13.500 4l2.500 3"/>'),  photo: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.500" cy="9.500" r="1.600"/><path d="M4 17l5-4.500 4 3.500 3-2.500 4.500 4"/>'),   audio: svg('<path d="M3 10v4M7 7v10M11 4v16"/><path d="M15 12h.01M18 12h.01M21 12h.01"/>'), color: svg('<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>'), card: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M8 10h8M12 10v5"/>'), dict: svg('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/>'),
  play: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7z" fill="currentColor"/></svg>', stop: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>',
  split: svg('<path d="M4 7h16M4 17h6M14 17h6M12 13v8"/>'), merge: svg('<path d="M4 6h16M4 12h9M17 10v9M13.500 15.500L17 19l3.500-3.500"/>'), bin: svg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'), down: svg('<path d="M6 9l6 6 6-6"/>')
};
const sideTabs = (list) => list.map(([k, t], i) => `<button class="${i ? '' : 'on'}" data-do="side" data-v="${k}">${t}</button>`).join('');
const menu = (label, items) => `<details class="menu"><summary class="b main">${label}${I.down}</summary><div>${items.map(([a, t, n]) => `<button ${a}><b>${t}</b><small>${n}</small></button>`).join('')}${window.PHONE ? '' : '<button data-do="open"><b>打開輸出資料夾</b></button>'}</div></details>`;
function actsView(here) {
  if (job) return ''; if (tab === 'movie') return movieActs(); if (tab === 'photo') return photoActs(); if (tab === 'card') return menu('輸出字卡', [...(window.PHONE ? [] : [['data-do="cmov"', '透明影片 MOV', '拖進剪輯軟體疊在影片上']]), ['data-do="cpng" data-v="full"', '透明圖片，跟畫面一樣大', 'PNG'], ['data-do="cpng" data-v="crop"', '透明圖片，裁到字的邊緣', 'PNG']]);
  if (!here || tab === 'dict') return ''; if (tab === 'color') return menu('輸出', [['data-do="mp4"', '調好色的影片', 'MP4，原本的聲音會留著'], ['data-do="cubeout"', '存成 LUT', '.cube，帶進剪輯軟體繼續用']]);
  if (step === 'set') return `<button class="b main" id="go" data-do="process" ${model() ? '' : 'disabled'}>產生字幕</button>`;
  return menu('輸出', [['data-do="out" data-w="srt"', '字幕', 'SRT'], ['data-do="out" data-w="txt"', '逐字稿', 'TXT'], ...(video() ? [] : [['data-do="out" data-w="wav"', '剪好的音檔', 'WAV，音質最好'], ['data-do="out" data-w="mp3"', '剪好的音檔', 'MP3，檔案比較小']])]);
}
function render() {
  const here = P && !job && !(tab === 'color' && P.kind !== 'video'); if (!(tab === 'color' && here)) { film.pause(); if (film.getAttribute('src')) { film.removeAttribute('src'); film.load(); } }
  $('#tabs').innerHTML = [['audio', '剪空秒'], ['movie', '剪片'], ['color', '調色'], ['card', '字卡'], ['photo', '照片'], ['dict', '詞庫']].filter(([k]) => !window.PHONE || ['photo', 'movie'].includes(k)).map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-do="tab" data-t="${k}" ${tab === k ? 'aria-current="page"' : ''} ${job ? 'disabled' : ''}>${I[k]}<span>${t}</span></button>`).join('');
  $('#who').innerHTML = job && tab !== 'audio' && tab !== 'color' ? `<b>${esc(job.title)}</b>` : tab === 'movie' ? movieWho() : tab === 'photo' ? photoWho() : P && !job && tab !== 'dict' ? `<b>${esc(P.name)}</b><button class="link" data-do="home">換檔案</button>` : `<b>${{ audio: '剪空秒和字幕', color: '影片調色', card: '字卡', dict: '詞庫' }[tab]}</b>`;
  $('#steps').innerHTML = here && tab === 'audio' ? [['set', video() ? '設定' : '確認空秒'], ['done', '校對字幕']].map(([k, t]) => `<button class="${step === k ? 'on' : ''}" data-do="step" data-s="${k}" ${k === 'done' && !(P.lines && P.lines.length) ? 'disabled' : ''}>${t}</button>`).join('') : '';
  $('#steps').hidden = !$('#steps').innerHTML; $('#acts').innerHTML = actsView(here);
  const pg = $('#page'); pg.scrollTop = 0; if (tab !== 'movie') movieLeave(); if (job) { document.body.classList.remove('photo', 'film'); pg.innerHTML = jobView(); return; }
  document.body.classList.toggle('film', tab === 'movie' && movieOpen()); document.body.classList.toggle('photo', tab === 'photo' && photoOpen() || tab === 'movie' && movieOpen()); if (tab === 'movie') { pg.innerHTML = movieView(); startMovie(); return; } if (tab === 'photo') { pg.innerHTML = photoView(); startPhoto(); return; } colHost = null;
  if (tab === 'card') { pg.innerHTML = cardView(); startCardTab(); return; }
  if (tab === 'dict') { pg.innerHTML = dictView(); return; } if (!here) { pg.innerHTML = homeView(); return; }
  if (tab === 'color') { pg.innerHTML = colorView(); startColor(); return; }
  if (step === 'set') { pg.innerHTML = setView(); if (!video()) drawSet(); } else { pg.innerHTML = doneView(); drawLines(); }
}
const act = {
  side: (b) => { const a = b.closest('.side'); $$('.seg.top button', a).forEach((x) => x.classList.toggle('on', x === b)); $$('[data-side]', a).forEach((x) => { x.hidden = x.dataset.side !== b.dataset.v; }); }, lookgroup: (b) => { lookGroup = b.dataset.v; drawLooks(); },
  tab: (b) => goTab(b.dataset.t), step: (b) => { stopSound(); step = b.dataset.s; render(); },
  home: async () => { stopSound(); await flush(); P = null; S = await api('state'); if (tab === 'dict' || tab === 'card') tab = 'audio'; render(); },
  pick: () => { const i = $('#pick'); i.accept = tab === 'color' ? 'video/*,.mov,.mkv' : 'audio/*,video/*,.m4a,.mov'; i.dataset.for = 'file'; i.value = ''; i.click(); }, cancel: () => api('job/' + job.id + '/cancel', {}),
  openp: (b) => openProject(b.dataset.id, b.dataset.t), delp: async (b) => { const p = S.projects.find((x) => x.id === b.dataset.id); if (!confirm(`要刪除工具裡的「${p.name}」嗎？字幕和調色設定也會一起刪掉，不能復原。你原本的檔案和輸出資料夾不受影響。`)) return; await api('project/' + p.id + '/delete', {}); S = await api('state'); render(); },
  fetch: async (b) => { const name = b.dataset.m; try { await watch(await api('model', { name }), '正在下載語音辨識模型'); S = await api('state'); await saveSettings({ model: name }); render(); say('模型準備好了，之後斷網也能用。'); } catch (e) { S = await api('state'); render(); oops(e); } },
  model: (b) => { saveSettings({ model: b.dataset.m }); $$('[data-do=model]').forEach((x) => x.classList.toggle('on', x === b)); }, open: () => api('open', {}),
  mkapp: async () => { say('正在製作⋯⋯', true); await api('app', {}); say('做好了。請把「影音工具」拖到螢幕下方的 Dock。接著關掉文字視窗，再點圖示打開。', true); },
  gap: (b) => choose(Number(b.dataset.i), true), hear: () => hear(gaps().find((g) => g.i === sel)), join: () => hear(gaps().find((g) => g.i === sel), true), cut: () => decide('cut'), keep: () => decide('keep'),
  filter: (b) => { filter = b.dataset.f; drawSet(); }, bulk: () => { gaps().forEach((g) => { if (!g.sound && !g.said) P.dec[g.i] = 'cut'; }); save({ dec: P.dec }); drawSet(); }, preset: (b) => { [P.min, P.keep] = b.dataset.p.split(',').map(Number); save({ min: P.min, keep: P.keep }); drawSet(); }, process,
  play: (b) => { const l = P.lines[lineOf(b)]; if (!player.paused && only) { const same = Math.abs(only - l.b) < .01; player.pause(); if (same) return; } playFrom(l.a, l.b); }, playall: () => { if (!player.paused) player.pause(); else playFrom(now > 0 && P.lines[now] ? P.lines[now].a : 0, null); },
  split: (b) => { const i = lineOf(b), inp = $('input', b.closest('.line')); split(i, inp.dataset.pos ? Number(inp.dataset.pos) : 0); }, merge: (b) => merge(lineOf(b)), fine: (b) => { const l = P.lines[lineOf(b)]; mark(); l.low = false; const li = b.closest('.line'); li.classList.remove('low'); { const n = $('.n', li); if (n) n.remove(); } flags(); save({ lines: P.lines }); },
  undo: () => { if (hist.length) { P.lines = JSON.parse(hist.pop()); changed(); $('#undo').disabled = !hist.length; } }, out: (b) => out(b.dataset.w), learn: remember, hush: () => say(''),
  unword: (b) => { const id = b.closest('[data-w]').dataset.w; saveSettings({ dict: S.settings.dict.filter((d) => d.id !== id) }); render(); },
  vplay: () => film.paused ? film.play().catch(oops) : film.pause(), mute: (b) => { film.muted = !film.muted; b.textContent = film.muted ? '開聲音' : '關聲音'; }, compare: () => { compare = !compare; dirty = true; drawColor(); },
  autoc: () => { if (film.videoWidth) tweak('auto' + Date.now(), autoColor(frame(160, 90).data)); }, cundo: () => { if (undo.length) { col = undo.pop(); lastKey = ''; dot = -1; dirty = true; save({ color: col }); drawColor(); } }, creset: () => { dot = -1; tweak('reset' + Date.now(), FRESH); },
  style: async () => { const n = prompt('幫這個風格取個名字', '我的風格'); if (!n || !n.trim()) return; await saveSettings({ styles: [...S.settings.styles, { id: 's' + Date.now(), label: n.trim().slice(0, 40), color: col }] }); drawLooks(); },
  unstyle: async (b) => { const k = looks()[b.dataset.n]; if (!confirm(`要刪除「${k.label}」嗎？`)) return; if (col.look === k.id) tweak('look', { look: 'none' }); await saveSettings({ styles: S.settings.styles.filter((s) => s.id !== k.id) }); drawLooks(); },
  look: async (b) => { const k = looks()[b.dataset.n]; await needCube(k.color.look); tweak('look' + k.id, k.color.curves ? k.color : { look: k.id }); }, cube: () => { const i = $('#pick'); i.accept = '.cube'; i.dataset.for = 'cube'; i.value = ''; i.click(); },
  ch: (b) => { ch = b.dataset.c; dot = -1; dirty = true; drawColor(); }, shape: (b) => { dot = -1; setPts(SHAPES[b.dataset.n], 'shape' + b.dataset.n); }, deldot: () => { const i = dot; dot = -1; setPts(col.curves[ch].filter((q, j) => j !== i), 'del' + Date.now()); },
  mp4: async () => { film.pause(); await flush(); await needCube(col.look); try { const r = await watch(await api(`project/${P.id}/video`, { cube: cubeText(bake(col, cubes)) }), '正在輸出影片'); render(); saved(r.name); } catch (e) { render(); oops(e); } },
  cubeout: async () => { await needCube(col.look); const r = await api(`project/${P.id}/cube`, { cube: cubeText(bake(col, cubes)) }); saved(r.name); }
};
document.addEventListener('click', async (e) => { if (e.target.id === 'wave') { const r = e.target.getBoundingClientRect(), t = (e.clientX - r.left) / r.width * P.audio.total, g = gaps().sort((a, b) => Math.max(a.a - t, t - a.b, 0) - Math.max(b.a - t, t - b.b, 0))[0]; if (g) choose(g.i, true); return; } const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; try { await act[b.dataset.do](b); } catch (x) { if (job) { job = null; render(); } oops(x); } });
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'mr' || t.id === 'kr') { P[t.id === 'mr' ? 'min' : 'keep'] = r1(Number(t.value)); save({ min: P.min, keep: P.keep }); drawSet(); } else if (t.id === 'lim') { $('#limt').textContent = t.value + ' 字'; } else if (t.dataset.k) tweak(t.dataset.k, { [t.dataset.k]: Number(t.value) }); else if (t.id === 'mix') tweak('mix', { mix: Number(t.value) });
  else if (t.id === 'seek' && film.duration) film.currentTime = t.value / 1000 * film.duration; else if (t.closest('.line')) { const l = P.lines[lineOf(t)]; if (was !== null && t.dataset.was === undefined) { t.dataset.was = l.text; mark(); } l.text = t.value; if (l.low || l.auto) { l.low = false; l.auto = ''; const li = t.closest('.line'); li.classList.remove('low', 'auto'); const n = $('.n', li); if (n) n.remove(); flags(); } save({ lines: P.lines }); }
});
document.addEventListener('change', (e) => {
  const t = e.target, w = t.closest('[data-w]');
  if (t.id === 'pick' && t.files[0]) { const f = t.files; if (t.dataset.for === 'cube') addCube(f[0]).catch(oops); else if (t.dataset.for === 'file') openFiles(f); } else if (t.id === 'auto') auto = t.checked; else if (t.id === 'lim') saveSettings({ limit: Number(t.value) }); else if (t.id === 'intro') { P.intro = Math.max(0, Number(t.value) || 0); save({ intro: P.intro }); }
  else if (w) saveSettings({ dict: S.settings.dict.map((d) => d.id === w.dataset.w ? { ...d, on: $('[data-on]', w).checked, heard: $('[data-heard]', w).value.trim() } : d) });
  else if (t.closest('.line') && t.dataset.was !== undefined) { const before = t.dataset.was; delete t.dataset.was; learn(lineOf(t), before, t.value); }
});
document.addEventListener('selectionchange', () => { const a = document.activeElement; if (a && a.closest && a.closest('.line') && a.tagName === 'INPUT') a.dataset.pos = a.selectionStart; });
document.addEventListener('keydown', (e) => {
  const t = e.target; if (e.isComposing || e.keyCode === 229) return;                     // 注音選字時不要誤觸
  if (t.closest('.line') && t.tagName === 'INPUT') { const i = lineOf(t); if (e.key === 'Enter') { e.preventDefault(); if (t.selectionStart > 0 && t.selectionStart < t.value.length) split(i, t.selectionStart); else { const n = $$('#lines input')[i + 1]; if (n) n.focus(); } } else if (e.key === 'Backspace' && i > 0 && t.selectionStart === 0 && t.selectionEnd === 0) { e.preventDefault(); merge(i - 1); } return; }
  if (e.key === 'Escape') $$('.menu[open]').forEach((m) => { m.open = false; });
  if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) && t.type !== 'checkbox' && t.type !== 'range') return;
  if (!$('#gaps') || job || e.metaKey || e.ctrlKey || e.altKey || t.type === 'range') return; const k = e.key.toLowerCase(), g = gaps().find((x) => x.i === sel); if (!g) return;
  if (k === ' ') { e.preventDefault(); hear(g); } else if (k === 'j') hear(g, true); else if (k === 'x') decide('cut'); else if (k === 'k') decide('keep'); else if (k === 'arrowdown' || k === 'arrowup') { e.preventDefault(); const l = shown(gaps()), n = l.findIndex((x) => x.i === sel) + (k === 'arrowdown' ? 1 : -1); if (l[n]) choose(l[n].i, true); }
});
document.addEventListener('click', (e) => { $$('.menu[open]').forEach((m) => { if (!m.contains(e.target) || e.target.closest('.menu div button')) m.open = false; }); });
document.addEventListener('submit', (e) => { if (e.target.id !== 'add') return; e.preventDefault(); const w = $('#nw').value.split(/[、,，\n]/).map((x) => x.trim()).filter((x, i, a) => x && a.indexOf(x) === i && !S.settings.dict.some((d) => d.word === x)); if (!w.length) { say('請填一個詞庫裡還沒有的詞。'); return; } const h = w.length === 1 ? $('#nh').value.trim() : ''; saveSettings({ dict: [...w.map((word, i) => ({ id: 'w' + Date.now() + i, word, heard: h, on: true })), ...S.settings.dict] }); render(); $('#nw').focus(); });
document.addEventListener('dragover', (e) => { e.preventDefault(); const d = $('#drop'); if (d) d.classList.add('over'); });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) { const d = $('#drop'); if (d) d.classList.remove('over'); } });
document.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files; if (!f.length) return; if (tab === 'movie' && !/\.(cube|srt)$/i.test(f[0].name)) { movieDrop([...f]).catch(oops); return; } if (tab === 'photo' && !/\.cube$/i.test(f[0].name)) { photoDrop([...f]).catch(oops); return; } if (/\.cube$/i.test(f[0].name)) { if ($('#view') || $('#pview') || $('#vview')) addCube(f[0]).catch(oops); } else if ($('#drop')) openFiles(f); else say('要換檔案的話，請先按右上角的「換檔案」。'); });
let rs = 0; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { if ($('#wave')) drawGap(); }, 120); });
addEventListener('DOMContentLoaded', () => api('state').then((s) => { S = s; if (window.PHONE) tab = 'photo'; render(); }).catch((e) => { $('#page').innerHTML = '<main class="wrap"><h1>工具沒有回應</h1><p>' + esc(e.message) + '</p></main>'; }));      // 等字卡和照片的程式都載入再開始
