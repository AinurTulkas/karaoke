// Arnés de pruebas: carga una página en jsdom con audio, YouTube y red simulados.
import { JSDOM } from 'jsdom';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../karaoke');
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

export async function setupDom(page, search = '', { fetchRoutes = {}, storage } = {}) {
  const raw = fs.readFileSync(path.join(root, page), 'utf8');
  const html = raw.replace(/<script[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/karaoke/' + page + search, pretendToBeVisual: true, runScripts: 'outside-only' });
  const w = dom.window;
  w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });
  w.scrollTo = () => {};
  w.ResizeObserver = class { observe() {} };
  w.eval(fs.readFileSync(path.join(root, 'libs/qrcode.js'), 'utf8'));
  const store = storage || memoryStorage();
  Object.assign(globalThis, {
    window: w,
    document: w.document,
    location: w.location,
    history: w.history,
    localStorage: store,
    getComputedStyle: w.getComputedStyle.bind(w),
    requestAnimationFrame: (f) => setTimeout(() => f(performance.now()), 16),
    ResizeObserver: w.ResizeObserver,
    HTMLElement: w.HTMLElement,
  });
  Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
  globalThis.fetch = async (url) => {
    const u = String(url);
    for (const [pat, fn] of Object.entries(fetchRoutes)) {
      if (u.includes(pat)) {
        const body = await fn(u);
        return { ok: true, status: 200, json: async () => body };
      }
    }
    if (u.endsWith('data/catalogo.json')) {
      const body = JSON.parse(fs.readFileSync(path.join(root, 'data/catalogo.json'), 'utf8'));
      return { ok: true, status: 200, json: async () => body };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  return { dom, w, document: w.document, storage: store };
}

/** YouTube simulado: el reproductor responde a play/pause y permite emitir estados. */
export function installFakeYT(w) {
  w.YT = {
    PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
    Player: class {
      constructor(id, opts) {
        this.opts = opts;
        this.state = -1;
        this.t = 0;
        this.loaded = null;
        w.__yt = this;
        setTimeout(() => opts.events.onReady && opts.events.onReady(), 0);
      }
      loadVideoById(id) { this.loaded = id; this.emit(1); }
      cueVideoById(id) { this.loaded = id; this.state = 5; }
      playVideo() { this.emit(1); }
      pauseVideo() { this.emit(2); }
      stopVideo() { this.emit(5); }
      getCurrentTime() { return this.t; }
      getDuration() { return 200; }
      getPlayerState() { return this.state; }
      emit(code) { this.state = code; this.opts.events.onStateChange && this.opts.events.onStateChange({ data: code }); }
    },
  };
}

export const $ = (sel) => document.querySelector(sel);
export const $$ = (sel) => [...document.querySelectorAll(sel)];
export const byText = (sel, text) => $$(sel).find((e) => e.textContent.includes(text));
export const click = (el) => el.dispatchEvent(new window.Event('click', { bubbles: true }));
export const typeInto = (el, value) => { el.value = value; el.dispatchEvent(new window.Event('input', { bubbles: true })); };

let fallos = 0;
export const ok = (c, m) => { if (!c) { fallos++; console.log('  FALLA:', m); } else console.log('  ok:', m); };
export const finish = () => { console.log(fallos === 0 ? '\nTodo bien.' : `\n${fallos} prueba(s) fallaron.`); process.exit(fallos === 0 ? 0 : 1); };
