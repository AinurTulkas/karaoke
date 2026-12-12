// Importa canciones al catálogo desde un CSV tipo Spotify con columnas:
// in_likes,freq,title,artist,explicit,genres,popularity,file
// (artist puede traer varios separados por ';' y genres varios separados por ',')
//
// Uso: node desarrollo/scripts/importar-csv.mjs archivo.csv [--desde=0] [--limite=300]
// Sin --limite importa todo el archivo desde --desde. Descarta duplicados contra
// el catálogo actual y entre sí. No publica: solo actualiza
// karaoke/data/catalogo.json en local; la publicación a GitHub la hace Gimli.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const rutaCatalogo = path.join(raiz, 'karaoke', 'data', 'catalogo.json');
const archivo = process.argv[2];
if (!archivo) {
  console.error('Uso: node desarrollo/scripts/importar-csv.mjs archivo.csv [--desde=0] [--limite=300]');
  process.exit(1);
}
const argNum = (nombre, defecto) => {
  const a = process.argv.find((x) => x.startsWith(`--${nombre}=`));
  return a ? Number(a.split('=')[1]) : defecto;
};
const desde = argNum('desde', 0);
const limite = argNum('limite', Infinity);

// Parser CSV mínimo con comillas (los géneros vienen entre comillas por sus comas).
function parseCsv(texto) {
  const filas = [];
  let fila = [], campo = '', enComillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (enComillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') enComillas = false;
      else campo += c;
    } else if (c === '"') enComillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); campo = '';
      if (fila.some((x) => x.trim())) filas.push(fila);
      fila = [];
    } else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); if (fila.some((x) => x.trim())) filas.push(fila); }
  const encabezado = filas.shift().map((h) => h.trim().replace(/^﻿/, ''));
  return filas.map((f) => Object.fromEntries(encabezado.map((h, i) => [h, (f[i] ?? '').trim()])));
}

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const catalogo = JSON.parse(fs.readFileSync(rutaCatalogo, 'utf8'));
const existentes = new Set(catalogo.canciones.map((s) => s.id));

// Si el artista ya está en el catálogo, se respeta el género que ya tiene ahí
// (p. ej. Carín León va en Norteño aunque Spotify lo marque banda).
const generoPorArtista = new Map();
for (const s of catalogo.canciones) {
  if (!generoPorArtista.has(s.a)) generoPorArtista.set(s.a, new Map());
  const m = generoPorArtista.get(s.a);
  m.set(s.g, (m.get(s.g) || 0) + 1);
}
for (const [artista, m] of generoPorArtista) {
  generoPorArtista.set(artista, [...m.entries()].sort((a, b) => b[1] - a[1])[0][0]);
}

// Mapeo de géneros de Spotify a los 13 géneros del karaoke, por el primer género.
function mapearGenero(generos, artista) {
  const g = generos.map((x) => x.trim().toLowerCase()).filter(Boolean);
  const primero = g[0] || '';
  const tiene = (...xs) => xs.some((x) => g.includes(x));
  if (tiene('navidad')) return 'Tradicionales y fiestas';
  if (tiene('corridos tumbados', 'corridos bélicos')) return 'Corridos tumbados y regional actual';
  if (primero === 'banda') return 'Banda';
  if (['norteño', 'tejano', 'música mexicana'].includes(primero)) return 'Norteño y regional';
  if (['grupera', 'duranguense'].includes(primero)) return 'Grupero';
  if (['ranchera', 'mariachi', 'bolero'].includes(primero)) return 'Ranchera y mariachi';
  if (['corrido', 'sierreño', 'sierreño triste'].includes(primero)) return 'Corridos tumbados y regional actual';
  if (primero.startsWith('cumbia') || primero === 'electrocumbia') return 'Cumbia';
  if (['salsa', 'bachata', 'tropical', 'merengue', 'vallenato'].includes(primero)) return 'Salsa, tropical y bachata';
  if (['reggaeton', 'pop urbano', 'hip hop mexicano', 'hip hop latino', 'rap en español', 'trap latino'].includes(primero)) return 'Urbano y pop latino';
  if (primero.startsWith('rock en español') || primero.startsWith('rock latino') || primero.startsWith('rock mexicano')
    || primero.startsWith('rock argentino') || primero.startsWith('ska') || primero === 'alternativa latina'
    || primero === 'indie mexicano' || primero === 'indie latino' || primero === 'reggae en español'
    || primero === 'rock cristiano' || primero === 'nu metal' || primero === 'metal en español') return 'Rock en español y ska';
  if (['pop latino', 'pop colombiano', 'pop en español', 'balada', 'trova', 'folk latino'].includes(primero)) return 'Pop en español';
  if (['canción napolitana', 'cantautor italiano', 'comedia'].includes(primero)) return 'Tradicionales y fiestas';
  if (!primero) return artista === 'Grupo Marrano' ? 'Grupero' : 'Inglés';
  // El resto (rock, metal, indie, hip hop en inglés, etc.) se canta en inglés.
  return 'Inglés';
}

const filas = parseCsv(fs.readFileSync(archivo, 'utf8')).slice(desde, desde + limite);
let agregadas = 0, duplicadas = 0, invalidas = 0, explicitas = 0;
const porGenero = {};
for (const r of filas) {
  const titulo = (r.title || '').trim();
  const artistas = (r.artist || '').split(';').map((x) => x.trim()).filter(Boolean);
  if (!titulo || !artistas.length) { invalidas++; console.log(`INVÁLIDA: ${JSON.stringify(r)}`); continue; }
  const [artista, ...colaboradores] = artistas;
  const id = `${slug(artista)}--${slug(titulo)}`;
  if (existentes.has(id)) { duplicadas++; console.log(`DUPLICADA: ${titulo} — ${artista}`); continue; }
  const genero = generoPorArtista.get(artista) || mapearGenero((r.genres || '').split(','), artista);
  const cancion = { id, g: genero, t: titulo, a: artista };
  if (colaboradores.length) cancion.c = colaboradores.join(', ');
  // explicit de Spotify es confirmado: x=2 (el importador de texto usa x=1, "puede ser").
  if (/^true$/i.test(r.explicit || '')) { cancion.x = 2; explicitas++; }
  catalogo.canciones.push(cancion);
  existentes.add(id);
  porGenero[genero] = (porGenero[genero] || 0) + 1;
  agregadas++;
}
fs.writeFileSync(rutaCatalogo, JSON.stringify(catalogo, null, 1) + '\n');
console.log(`RESUMEN agregadas=${agregadas} duplicadas=${duplicadas} invalidas=${invalidas} explicitas=${explicitas} total_catalogo=${catalogo.canciones.length}`);
console.log('POR_GENERO ' + JSON.stringify(porGenero));
