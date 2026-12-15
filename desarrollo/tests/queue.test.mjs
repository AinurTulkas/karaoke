import { buildOrder, passPatch, canPass, leaderboard, recentHistory, waitingItems, duelMessage, explicitAllowed, pendingCount, sortHistory, positionOf, DEFAULT_SETTINGS } from '../../karaoke/js/queue.js';
import { LocalBackend } from '../../karaoke/js/backend.js';

let fallos = 0;
const ok = (c, m) => { if (!c) { fallos++; console.log('  FALLA:', m); } else console.log('  ok:', m); };
const q = (items) => Object.fromEntries(items.map((i, n) => [i.id, { status: 'queued', addedAt: n + 1, name: i.pid, ...i }]));
const ids = (o) => o.map((x) => x.id).join(',');

console.log('Orden de turnos');
{
  const Q = q([{ id: 'a1', pid: 'ana' }, { id: 'b1', pid: 'beto' }, { id: 'a2', pid: 'ana' }, { id: 'a3', pid: 'ana' }, { id: 'c1', pid: 'cris' }]);
  const o = buildOrder(Q, [], null, DEFAULT_SETTINGS);
  console.log('   ', ids(o));
  ok(ids(o) === 'a1,b1,a2,a3,c1', 'sin historial: respeta la llegada; Ana nunca canta más de 2 seguidas');
}
{
  const Q = q([{ id: 'a1', pid: 'ana' }, { id: 'a2', pid: 'ana' }, { id: 'a3', pid: 'ana' }, { id: 'b1', pid: 'beto' }]);
  const o = buildOrder(Q, [], null, DEFAULT_SETTINGS);
  console.log('   ', ids(o));
  ok(ids(o) === 'a1,a2,b1,a3', 'después de 2 seguidas de Ana, sigue Beto aunque haya llegado después');
}
{
  const Q = q([{ id: 'a1', pid: 'ana' }, { id: 'a2', pid: 'ana' }, { id: 'a3', pid: 'ana' }]);
  const o = buildOrder(Q, [], null, DEFAULT_SETTINGS);
  ok(ids(o) === 'a1,a2,a3', 'si nadie más se apunta, Ana puede seguir');
}
{
  const Q = q([{ id: 'a3', pid: 'ana' }, { id: 'b1', pid: 'beto' }]);
  const hist = [{ pid: 'ana', at: 1 }, { pid: 'ana', at: 2 }];
  const o = buildOrder(Q, hist, null, DEFAULT_SETTINGS);
  ok(ids(o) === 'b1,a3', 'el historial cuenta: Ana ya cantó 2 seguidas, toca a Beto');
}
{
  const Q = q([{ id: 'a3', pid: 'ana' }, { id: 'b1', pid: 'beto' }]);
  const o = buildOrder(Q, [{ pid: 'ana', at: 1 }], { pid: 'ana', id: 'a2' }, DEFAULT_SETTINGS);
  ok(ids(o) === 'b1,a3', 'la canción en curso cuenta para la regla de seguidas');
}
{
  const Q = q([{ id: 'a1', pid: 'ana' }, { id: 'b1', pid: 'beto' }, { id: 'c1', pid: 'cris' }, { id: 'd1', pid: 'dani' }]);
  // Ana está cantando/esperando y pasa su turno: Beto pasa a ser el actual.
  const hist = [];
  const a = Q.a1;
  Object.assign(Q.a1, passPatch(a, hist.length, DEFAULT_SETTINGS));
  Q.b1.status = 'current';
  const o = buildOrder(Q, hist, { pid: 'beto', id: 'b1' }, DEFAULT_SETTINGS);
  console.log('   ', ids(o));
  ok(ids(o) === 'c1,a1,d1', 'quien pasa se recorre dos lugares: después del actual y de Cris, antes de Dani');
}
{
  const Q = q([{ id: 'a1', pid: 'ana', holdSlots: 2, passedAt: 0 }]);
  ok(ids(buildOrder(Q, [], null, DEFAULT_SETTINGS)) === 'a1', 'si solo queda quien pasó, no se queda atorado');
  ok(canPass({ passes: 1 }, DEFAULT_SETTINGS) && !canPass({ passes: 2 }, DEFAULT_SETTINGS), 'máximo 2 pases por canción');
  ok(pendingCount(q([{ id: 'x', pid: 'ana' }, { id: 'y', pid: 'ana' }, { id: 'z', pid: 'beto' }]), 'ana') === 2, 'cuenta pendientes por persona');
  ok(positionOf([{ id: 'x' }, { id: 'y' }], 'y') === 2, 'posición en la cola');
}

console.log('Marcador y duelos');
{
  const H = [
    { pid: 'ana', name: 'Ana', songId: 's1', title: 'Canción 1', score: 78, at: 1 },
    { pid: 'ana', name: 'Ana', songId: 's2', title: 'Canción 2', score: 91, at: 2 },
    { pid: 'beto', name: 'Beto', songId: 's1', title: 'Canción 1', score: 85, at: 3 },
    { pid: 'cris', name: 'Cris', songId: 's3', title: 'Canción 3', score: null, at: 4 },
  ];
  const lb = leaderboard(H);
  ok(lb.length === 2 && lb[0].name === 'Ana' && lb[0].score === 91 && lb[0].title === 'Canción 2', 'marcador: mejor de cada persona con su canción; sin calificación no entra');
  const d = duelMessage(H, H[2]);
  ok(d && d.tipo === 'gana' && d.rival === 'Ana', 'duelo: Beto supera a Ana en la misma canción');
  const d2 = duelMessage(H, { pid: 'dani', name: 'Dani', songId: 's1', score: 60, at: 5 });
  ok(d2 && d2.tipo === 'pierde' && d2.rivalScore === 85, 'duelo: el mejor rival es Beto (85)');
  ok(duelMessage(H, H[1]) === null, 'sin rival en esa canción no hay duelo');
  ok(sortHistory({ b: { at: 2 }, a: { at: 1 } })[0].id === 'a', 'historial ordenado por hora');
}

console.log('Historial visible y hora de entrada');
{
  const H = Array.from({ length: 7 }, (_, i) => ({ pid: 'p' + i, name: 'P' + i, title: 'T' + i, score: i === 6 ? null : 50 + i, at: i + 1 }));
  const last = recentHistory(H, 5);
  ok(last.length === 5 && last[0].name === 'P6' && last[0].score === null && last[4].name === 'P2', 'últimas 5, de la más reciente a la más antigua, incluyendo sin calificar');
}
{
  // Ana apunta temprano pero canta después de las 9:30 (t=100). Beto y Cris ya esperan.
  const Q = {
    a1: { status: 'queued', pid: 'ana', name: 'Ana', addedAt: 1, notBefore: 100 },
    b1: { status: 'queued', pid: 'beto', name: 'Beto', addedAt: 2 },
    c1: { status: 'queued', pid: 'cris', name: 'Cris', addedAt: 3 },
    d1: { status: 'queued', pid: 'dani', name: 'Dani', addedAt: 150 },
  };
  ok(ids(buildOrder(Q, [], null, DEFAULT_SETTINGS, 50)) === 'b1,c1', 'antes de su hora no entra a la cola');
  ok(waitingItems(Q, 50).map((x) => x.id).join(',') === 'a1', 'queda en espera de su hora');
  ok(ids(buildOrder(Q, [], null, DEFAULT_SETTINGS, 100)) === 'b1,c1,a1', 'a su hora se suma detrás de quienes ya esperaban, sin brincar');
  ok(ids(buildOrder(Q, [], null, DEFAULT_SETTINGS, 200)) === 'b1,c1,a1,d1', 'quien se apunta después de su hora va detrás de ella');
}

console.log('Contenido explícito');
ok(explicitAllowed({ x: 2 }, 'etiqueta') && explicitAllowed({ x: 1 }, 'etiqueta'), 'etiqueta: se muestran todas');
ok(!explicitAllowed({ x: 2 }, 'ocultar-si') && explicitAllowed({ x: 1 }, 'ocultar-si'), 'ocultar-si: se ocultan solo las seguras');
ok(!explicitAllowed({ x: 1 }, 'ocultar-todo') && explicitAllowed({}, 'ocultar-todo'), 'ocultar-todo: se ocultan seguras y posibles');

console.log('Capa de datos local');
{
  const store = new Map();
  const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) };
  const bus = [];
  const mkChannel = () => { const ch = { onmessage: null, postMessage() { bus.forEach((o) => o !== ch && o.onmessage && o.onmessage()); } }; bus.push(ch); return ch; };
  const A = new LocalBackend({ storage, channel: mkChannel() });
  const B = new LocalBackend({ storage, channel: mkChannel() });
  const vistos = [];
  B.on('rooms/ABCD/queue', (v) => vistos.push(v));
  await new Promise((r) => setTimeout(r, 5));
  const k = await A.push('rooms/ABCD/queue', { pid: 'ana', status: 'queued' });
  await new Promise((r) => setTimeout(r, 5));
  ok(vistos.length === 2 && vistos[0] === null && vistos[1][k].pid === 'ana', 'B ve en vivo lo que escribe A');
  await A.update('rooms/ABCD/queue/' + k, { status: 'done', 'extra/score': 80 });
  const v = await B.get('rooms/ABCD/queue/' + k);
  ok(v.status === 'done' && v.extra.score === 80, 'update con rutas anidadas');
  await A.tx('rooms/ABCD/count', (c) => (c || 0) + 1);
  await A.tx('rooms/ABCD/count', (c) => (c || 0) + 1);
  ok((await B.get('rooms/ABCD/count')) === 2, 'transacción suma 2');
  await A.remove('rooms/ABCD/queue/' + k);
  ok((await B.get('rooms/ABCD/queue')) === null, 'remove borra y deja el nodo vacío');
}

console.log(fallos === 0 ? '\nTodo bien.' : `\n${fallos} prueba(s) fallaron.`);
process.exit(fallos === 0 ? 0 : 1);
