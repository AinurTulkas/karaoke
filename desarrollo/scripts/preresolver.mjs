// Pre-resuelve videos de karaoke del catálogo usando la cuota diaria de YouTube
// (100 búsquedas/día) y guarda el resultado en Firebase (resueltas/<songId>),
// para que la app no gaste cuota ni espere búsqueda la noche del karaoke.
//
// Uso: node desarrollo/scripts/preresolver.mjs [--limite 90]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchLyrics } from '../../karaoke/js/lyrics.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const limite = Number((process.argv.find((a) => a.startsWith('--limite=')) || '--limite=90').split('=')[1]);
const mostrarOrden = Number((process.argv.find((a) => a.startsWith('--mostrar-orden=')) || '--mostrar-orden=0').split('=')[1]);
const config = fs.readFileSync(path.join(root, 'karaoke/js/config.js'), 'utf8');
const key = (config.match(/youtubeApiKey:\s*'([^']+)'/) || [])[1];
const dbUrl = (config.match(/databaseURL:\s*'([^']+)'/) || [])[1];
if (!key || !dbUrl) throw new Error('Falta youtubeApiKey o databaseURL en config.js');
const catalogo = JSON.parse(fs.readFileSync(path.join(root, 'karaoke/data/catalogo.json'), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const headers = { Referer: 'https://atiktechmx.com/karaoke/pantalla.html' };

const isoToSeconds = (iso) => {
  const m = String(iso || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  return m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0;
};

async function buscarVideo(song, durationHint) {
  const q = song.a + ' ' + song.t + ' karaoke';
  const base = 'https://www.googleapis.com/youtube/v3';
  const r1 = await fetch(base + '/search?' + new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', videoSyndicated: 'true', maxResults: '6', q, key }), { headers });
  const j1 = await r1.json();
  if (!r1.ok) throw new Error((j1.error && j1.error.message) || 'YouTube respondió ' + r1.status);
  const items = j1.items || [];
  if (!items.length) return null;
  const ids = items.map((i) => i.id.videoId).join(',');
  const r2 = await fetch(base + '/videos?' + new URLSearchParams({ part: 'contentDetails,status', id: ids, key }), { headers });
  const j2 = await r2.json();
  const det = Object.fromEntries((j2.items || []).map((v) => [v.id, v]));
  const out = items.map((i) => {
    const d = det[i.id.videoId];
    const dur = d ? isoToSeconds(d.contentDetails.duration) : 0;
    const title = i.snippet.title || '';
    let score = 0;
    if (/karaoke|instrumental|pista|sin voz/i.test(title)) score += 3;
    const norm = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const tw = norm(song.t).split(/[^a-z0-9]+/).filter((w) => w.length > 2);
    const vw = new Set(norm(title).split(/[^a-z0-9]+/));
    if (tw.length) score += (tw.filter((w) => vw.has(w)).length / tw.length) * 6 - 3;
    if (/\b(live|en vivo|reaction|cover|tutorial)\b/i.test(title)) score -= 2;
    if (durationHint && dur) score -= Math.min(5, Math.abs(dur - durationHint) / 8);
    return { id: i.id.videoId, title, durationSec: dur, embeddable: d ? d.status.embeddable !== false : true, score };
  }).filter((c) => c.embeddable).sort((a, b) => b.score - a.score);
  return out[0] || null;
}

const resueltas = (await (await fetch(dbUrl + '/resueltas.json')).json()) || {};
const pendientes = catalogo.canciones.filter((s) => !(resueltas[s.id] && resueltas[s.id].videoId));
// Prioridad familiar: las canciones con p (número de la lista de Nochebuena)
// se resuelven primero, en ese orden. El resto va por rondas de género:
// cobertura pareja aunque solo se avance una parte.
const prioritarias = pendientes.filter((s) => s.p).sort((a, b) => a.p - b.p);
const porGenero = new Map();
for (const s of pendientes.filter((s) => !s.p)) {
  if (!porGenero.has(s.g)) porGenero.set(s.g, []);
  porGenero.get(s.g).push(s);
}
const ordenadas = [...prioritarias];
let quedan = true;
while (quedan) {
  quedan = false;
  for (const lista of porGenero.values()) {
    if (lista.length) { ordenadas.push(lista.shift()); quedan = true; }
  }
}

console.log(`Catálogo: ${catalogo.canciones.length} · ya resueltas: ${catalogo.canciones.length - pendientes.length} · pendientes: ${pendientes.length} · hoy hasta ${limite}`);
if (mostrarOrden > 0) {
  for (const s of ordenadas.slice(0, mostrarOrden)) console.log(`${s.p ? 'P' + s.p : '--'} ${s.t} - ${s.a}`);
  process.exit(0);
}
let hechas = 0, sinVideo = 0, conLetra = 0;
for (const song of ordenadas.slice(0, limite)) {
  let letra = null;
  try { letra = await fetchLyrics({ artist: song.a, title: song.t, duration: null }); } catch { /* sin letra */ }
  let video;
  try {
    video = await buscarVideo(song, letra && letra.duration);
  } catch (e) {
    console.log('ALTO:', e.message);
    break;
  }
  if (!video) { sinVideo++; console.log('sin video:', song.t, '-', song.a); continue; }
  const tieneLetra = !!(letra && letra.lines && letra.lines.length);
  if (tieneLetra) conLetra++;
  const res = await fetch(dbUrl + '/resueltas/' + encodeURIComponent(song.id) + '.json', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ videoId: video.id, offset: 0, at: Date.now(), tituloVideo: video.title, duracionVideo: video.durationSec, letraSincronizada: tieneLetra }),
  });
  if (!res.ok) { console.log('ALTO al guardar:', res.status); break; }
  hechas++;
  console.log(`${hechas}. ${song.t} - ${song.a} -> ${video.title.slice(0, 60)}${tieneLetra ? ' [letra]' : ''}`);
  await sleep(250);
}
console.log(`RESUMEN resueltas_hoy=${hechas} sin_video=${sinVideo} con_letra_sincronizada=${conLetra} pendientes_restantes=${pendientes.length - hechas}`);
