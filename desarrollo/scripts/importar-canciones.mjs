// Importa canciones nuevas al catálogo desde un archivo de texto.
// Formato por línea:  Título — Artista | Género | explícita   (la última parte es opcional)
// Uso: node desarrollo/scripts/importar-canciones.mjs archivo.txt
// Descarta duplicados contra el catálogo actual y entre sí. No publica: solo actualiza
// karaoke/data/catalogo.json en local; la publicación a GitHub la hace Gimli.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const rutaCatalogo = path.join(raiz, 'karaoke', 'data', 'catalogo.json');
const archivo = process.argv[2];
if (!archivo) { console.error('Uso: node desarrollo/scripts/importar-canciones.mjs archivo.txt'); process.exit(1); }

const catalogo = JSON.parse(fs.readFileSync(rutaCatalogo, 'utf8'));
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const clave = (t, a) => `${slug(a)}--${slug(t)}`;
const existentes = new Set(catalogo.canciones.map((s) => s.id));
const generoPorSlug = new Map(catalogo.generos.map((g) => [slug(g), g]));

let agregadas = 0, duplicadas = 0, invalidas = 0;
for (const lineaCruda of fs.readFileSync(archivo, 'utf8').split(/\r?\n/)) {
  const linea = lineaCruda.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim();
  if (!linea || linea.startsWith('#')) continue;
  const partes = linea.split('|').map((p) => p.trim());
  const m = partes[0].match(/^(.+?)\s*[—–-]\s*(.+)$/);
  const genero = partes[1] ? generoPorSlug.get(slug(partes[1])) : null;
  if (!m || !genero) { invalidas++; console.log(`INVÁLIDA: ${lineaCruda}`); continue; }
  const [, titulo, artista] = m;
  const id = clave(titulo, artista);
  if (existentes.has(id)) { duplicadas++; console.log(`DUPLICADA: ${titulo} — ${artista}`); continue; }
  const cancion = { id, g: genero, t: titulo.trim(), a: artista.trim() };
  if (/expl/i.test(partes[2] || '')) cancion.x = 1;
  catalogo.canciones.push(cancion);
  existentes.add(id);
  agregadas++;
}
fs.writeFileSync(rutaCatalogo, JSON.stringify(catalogo, null, 1) + '\n');
console.log(`RESUMEN agregadas=${agregadas} duplicadas=${duplicadas} invalidas=${invalidas} total_catalogo=${catalogo.canciones.length}`);
