/* 手機版：沒有後端程式，設定存在瀏覽器裡，照片全部在手機上處理。這一頁不會把任何東西傳出去。 */
'use strict';
window.PHONE = true;
(() => {
const box = new Promise((ok, no) => { const r = indexedDB.open('photo-tool', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }).catch(() => null);
const memo = {};
const kv = async (k, v) => { const d = await box; if (!d) { if (v !== undefined) memo[k] = v; return memo[k]; } return new Promise((ok, no) => { const s = d.transaction('kv', v === undefined ? 'readonly' : 'readwrite').objectStore('kv'), r = v === undefined ? s.get(k) : s.put(v, k); r.onsuccess = () => ok(v === undefined ? r.result : v); r.onerror = () => no(r.error); }); };
const START = { dict: [], styles: [], card: null, model: '', limit: 16 }, web = window.fetch.bind(window), answer1 = (v, code = 200) => new Response(typeof v === 'string' ? v : JSON.stringify(v), { status: code });
window.fetch = async (url, opt = {}) => {
  if (typeof url !== 'string' || !url.startsWith('/api/')) return web(url, opt); const p = url.slice(5).split(/[/?]/), body = typeof opt.body === 'string' ? JSON.parse(opt.body) : {};
  if (p[0] === 'state') return answer1({ projects: [], models: [], out: '', settings: { ...START, ...(await kv('settings') || {}) } });
  if (p[0] === 'settings') { await kv('settings', { ...(await kv('settings') || {}), ...body }); return answer1({ ok: true }); }
  if (p[0] === 'lut') { if (opt.method === 'POST') { const id = 'c' + Date.now(); await kv(id, body.text); return answer1({ id }); } const t = await kv(p[1]); return t ? answer1(t) : answer1({ error: '找不到。' }, 404); }
  return answer1({ error: '這個功能在電腦版。' }, 404);
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((r) => setTimeout(() => r.active.postMessage('fonts'), 4000)).catch(console.error);      // 開好之後在背景把字型存起來，斷網也能用
})();
