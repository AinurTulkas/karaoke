import { parseLrc, indexAt, packLines, unpackLines, pickBest } from '../../karaoke/js/lyrics.js';
import { parseYouTubeId } from '../../karaoke/js/youtube.js';
import { norm, searchCatalog } from '../../karaoke/js/catalog.js';
import fs from 'fs';
let fallos = 0;
const ok = (c, m) => { if (!c) { fallos++; console.log('  FALLA:', m); } else console.log('  ok:', m); };

const lrc = `[ar:Alguien]\n[ti:Título]\n[00:12.50] Primera línea\n[00:20.00]Segunda\n[00:25.10][01:05.00]Coro\n[00:30.00]\n`;
const L = parseLrc(lrc);
ok(L.length === 5 && L[0].t === 12.5 && L[0].text === 'Primera línea', 'LRC: ignora etiquetas y lee tiempos');
ok(L.filter((l) => l.text === 'Coro').length === 2 && L[4].t === 65, 'LRC: una línea con dos tiempos se repite');
ok(L[3].text === '' && L[3].t === 30, 'LRC: línea vacía marca una pausa');
ok(indexAt(L, 5) === -1 && indexAt(L, 12.5) === 0 && indexAt(L, 21) === 1 && indexAt(L, 999) === 4, 'indexAt encuentra la línea actual');
ok(unpackLines(packLines(L)).length === 5, 'empaquetar y desempaquetar');
ok(pickBest([{ syncedLyrics: 'x', duration: 200 }, { syncedLyrics: 'y', duration: 250 }, { syncedLyrics: null, duration: 251 }], 248).duration === 250, 'elige la letra con duración más cercana y con tiempos');
ok(pickBest([{ syncedLyrics: null }], 100) === null, 'sin letra sincronizada devuelve null');

ok(parseYouTubeId('https://www.youtube.com/watch?v=UBMhCWyRhXU&t=3') === 'UBMhCWyRhXU', 'enlace watch');
ok(parseYouTubeId('https://youtu.be/UBMhCWyRhXU?si=abc') === 'UBMhCWyRhXU', 'enlace corto');
ok(parseYouTubeId('https://www.youtube.com/shorts/UBMhCWyRhXU') === 'UBMhCWyRhXU', 'enlace shorts');
ok(parseYouTubeId('hola') === null, 'texto no válido');

const data = JSON.parse(fs.readFileSync(new URL('../../karaoke/data/catalogo.json', import.meta.url)));
const songs = data.canciones.map((s) => ({ ...s, _n: norm(s.t + ' ' + s.a + ' ' + (s.c || '')), _t: norm(s.t) }));
ok(songs.length >= 600 && new Set(songs.map((s) => s.id)).size === songs.length
  && songs.every((s) => data.generos.includes(s.g)), 'catálogo sin ids repetidos y géneros válidos');
ok(searchCatalog(songs, 'carin leon que vuelvas').some((s) => s.t === 'Que vuelvas'), 'búsqueda sin acentos y por artista + título');
ok(searchCatalog(songs, 'nunca es suficiente')[0].a === 'Los Ángeles Azules', 'búsqueda por título');
ok(searchCatalog(songs, '', { genre: 'Cumbia', limit: songs.length }).length
  === songs.filter((s) => s.g === 'Cumbia').length, 'filtro por género');
ok(searchCatalog(songs, '', { policy: 'ocultar-todo', limit: songs.length }).length
  === songs.length - songs.filter((s) => s.x).length, 'política de explícitas oculta marcadas');
ok(searchCatalog(songs, 'la planta').some((s) => s.a === 'Caos'), 'La planta de Caos está en el catálogo');
console.log(fallos === 0 ? '\nTodo bien.' : `\n${fallos} prueba(s) fallaron.`);
process.exit(fallos === 0 ? 0 : 1);
