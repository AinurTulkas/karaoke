// Pruebas del motor de tono y de calificación. Ejecutar con: node tests/pitch.test.mjs
import {
  createYin,
  freqToMidi,
  PerformanceTracker,
  noteName,
  wrapCents,
} from '../../karaoke/js/pitch.js';

let fallos = 0;
const ok = (cond, msg) => {
  if (!cond) {
    fallos++;
    console.log('  FALLA:', msg);
  } else {
    console.log('  ok:', msg);
  }
};

// Señal tipo voz: fundamental + armónicos con amplitud decreciente.
function voz(freq, sr, n, fase = 0) {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    b[i] =
      0.5 * Math.sin(2 * Math.PI * freq * t + fase) +
      0.25 * Math.sin(2 * Math.PI * 2 * freq * t + fase) +
      0.12 * Math.sin(2 * Math.PI * 3 * freq * t + fase) +
      0.06 * Math.sin(2 * Math.PI * 4 * freq * t + fase);
  }
  return b;
}

console.log('Detección de tono');
for (const sr of [44100, 48000]) {
  const yin = createYin(sr);
  for (const f of [98, 130.81, 220, 329.63, 440, 659.25]) {
    const r = yin(voz(f, sr, 2048));
    const cents = r ? 1200 * Math.log2(r.freq / f) : NaN;
    ok(r && Math.abs(cents) < 5, `sr=${sr} f=${f} Hz -> ${r ? r.freq.toFixed(2) : 'null'} Hz (error ${cents.toFixed(2)} cents)`);
  }
}
{
  const yin = createYin(48000);
  const ruido = new Float32Array(2048).map(() => Math.random() * 2 - 1);
  const r = yin(ruido);
  ok(r === null || r.clarity < 0.8, 'ruido blanco no da un tono claro');
  const silencio = new Float32Array(2048);
  ok(yin(silencio) === null, 'silencio no da tono');
}
{
  const yin = createYin(96000);
  const r = yin(voz(220, 96000, 4096));
  ok(r && Math.abs(1200 * Math.log2(r.freq / 220)) < 5, 'sr=96000 con buffer de 4096 detecta 220 Hz');
}

console.log('Utilidades');
ok(noteName(69) === 'La4', 'midi 69 es La4');
ok(noteName(60) === 'Do4', 'midi 60 es Do4');
ok(Math.abs(freqToMidi(440) - 69) < 1e-9, 'freqToMidi(440) = 69');
ok(wrapCents(60) === -40 && wrapCents(-60) === 40, 'wrapCents envuelve a (-50, 50]');

// Simula cuadros a 40 Hz (25 ms).
const DT = 0.025;
function simular(tracker, segundos, generador) {
  const n = Math.round(segundos / DT);
  for (let i = 0; i < n; i++) tracker.push(DT, generador(i * DT));
}

console.log('Calificación');

// Cantante que sostiene notas firmes y variadas (con vibrato leve).
function cantante(t) {
  const notas = [60, 62, 64, 65, 67, 69, 67, 65];
  const idx = Math.floor(t / 0.6) % notas.length;
  const dentro = t % 0.6;
  if (dentro > 0.52) return { voiced: false, midi: null }; // respiro entre notas
  const vibrato = 0.12 * Math.sin(2 * Math.PI * 5 * t);
  return { voiced: true, midi: notas[idx] + 0.1 + vibrato };
}
const A = new PerformanceTracker('fiesta');
simular(A, 20, cantante);
const sa = A.summary();
console.log('   cantante firme ->', sa.score, JSON.stringify({ p: +sa.presence.toFixed(2), f: +sa.steadiness.toFixed(2), c: +sa.centered.toFixed(2), v: +sa.variety.toFixed(2) }));
ok(sa.score >= 80, 'cantante firme y variado saca 80 o más');

// Cantante desafinado pero constante (todas las notas 0.45 de semitono arriba): la tolerancia de tonalidad lo compensa.
const A2 = new PerformanceTracker('normal');
simular(A2, 20, (t) => {
  const r = cantante(t);
  return r.voiced ? { voiced: true, midi: r.midi + 0.35 } : r;
});
const sa2 = A2.summary();
console.log('   desfase constante ->', sa2.score, 'desfase estimado', sa2.offsetCents.toFixed(1), 'cents');
ok(sa2.score >= 70, 'un desfase constante en todo el canto no castiga');

// Quien habla: tonos cortos que se deslizan sin sostenerse.
let semilla = 7;
const rnd = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
const B = new PerformanceTracker('fiesta');
simular(B, 20, (t) => {
  if (rnd() < 0.25) return { voiced: false, midi: null };
  return { voiced: true, midi: 55 + 6 * Math.sin(t * 7.3) + rnd() * 2 };
});
const sb = B.summary();
console.log('   hablando ->', sb.score);
ok(sb.score < sa.score - 25, 'hablar o deslizarse puntúa claramente menos que cantar firme');

// Quien sostiene una sola nota todo el tiempo (trampa): variedad baja.
const C = new PerformanceTracker('fiesta');
simular(C, 20, () => ({ voiced: true, midi: 64.02 }));
const sc = C.summary();
console.log('   una sola nota ->', sc.score, 'variedad', sc.variety.toFixed(2));
ok(sc.score < sa.score, 'sostener una sola nota no supera a cantar varias');

// Silencio.
const D = new PerformanceTracker('fiesta');
simular(D, 20, () => ({ voiced: false, midi: null }));
ok(D.summary().score === 0, 'silencio total da 0');

// Dificultad: el mismo canto puntúa menos en "pro" que en "fiesta".
const E1 = new PerformanceTracker('fiesta');
const E2 = new PerformanceTracker('pro');
const ruidoso = (t) => {
  const r = cantante(t);
  return r.voiced ? { voiced: true, midi: r.midi + (rnd() - 0.5) * 0.7 } : r;
};
simular(E1, 20, ruidoso);
simular(E2, 20, ruidoso);
console.log('   misma voz: fiesta', E1.summary().score, 'pro', E2.summary().score);
ok(E1.summary().score >= E2.summary().score, 'fiesta puntúa igual o más que pro');

// El resumen parcial no altera el resultado final.
const F = new PerformanceTracker('fiesta');
let parcial = 0;
for (let i = 0; i < Math.round(20 / DT); i++) {
  F.push(DT, cantante(i * DT));
  if (i % 20 === 0) parcial = F.summary().score;
}
ok(Math.abs(F.summary().score - sa.score) <= 1, `llamar summary() durante el canto no cambia el puntaje final (${F.summary().score} vs ${sa.score})`);

console.log(fallos === 0 ? '\nTodo bien.' : `\n${fallos} prueba(s) fallaron.`);
process.exit(fallos === 0 ? 0 : 1);
