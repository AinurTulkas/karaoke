import { LocalBackend, ROOM_TTL_MS, roomExpiresAt, isRoomExpired, isScheduledPending, isPaused, touchRoom, markRoomClosed, pruneRoomIfExpired } from '../../karaoke/js/backend.js';

let fallos = 0;
const ok = (c, m) => { if (!c) { fallos++; console.log('  FALLA:', m); } else console.log('  ok:', m); };
const DIA = 24 * 60 * 60 * 1000;

console.log('Vida de la sala (7 días)');
ok(ROOM_TTL_MS === 7 * DIA, 'el plazo es de 7 días');
{
  const creada = 1_000_000;
  ok(roomExpiresAt({ createdAt: creada }) === creada + ROOM_TTL_MS, 'sala vieja sin expiresAt vence 7 días tras crearse');
  ok(roomExpiresAt({ createdAt: creada, closedAt: creada + DIA }) === creada + DIA + ROOM_TTL_MS, 'sin expiresAt manda el cierre');
  ok(roomExpiresAt({ expiresAt: 123, createdAt: creada }) === 123, 'expiresAt explícito manda');
  ok(!isRoomExpired({ createdAt: creada }, creada + 6 * DIA), 'a los 6 días sigue viva');
  ok(isRoomExpired({ createdAt: creada }, creada + 7 * DIA), 'a los 7 días vence');
}

console.log('Cerrar, reabrir y vencer con backend local');
{
  const b = new LocalBackend();
  const t0 = b.now();
  await b.set('rooms/ABCD/meta', { createdAt: t0, hostHash: 'x', settings: {} });
  await b.set('rooms/ABCD/queue/q1', { title: 'Canción' });

  await markRoomClosed(b, 'ABCD');
  let meta = await b.get('rooms/ABCD/meta');
  ok(!!meta.closedAt, 'al cerrar queda marcada como cerrada');
  ok(meta.expiresAt >= t0 + ROOM_TTL_MS && meta.expiresAt < t0 + ROOM_TTL_MS + 5000, 'al cerrar vence en 7 días');
  ok(!!(await b.get('rooms/ABCD/queue/q1')), 'al cerrar no se borra la cola');

  await touchRoom(b, 'ABCD', { reopen: true });
  meta = await b.get('rooms/ABCD/meta');
  ok(!meta.closedAt, 'al reabrir se quita la marca de cerrada');
  ok(meta.expiresAt >= b.now() + ROOM_TTL_MS - 5000, 'al reconectar se extiende otros 7 días');

  // Sala vencida: se elimina completa al primer acceso.
  await b.set('rooms/WXYZ/meta', { createdAt: t0 - 8 * DIA, hostHash: 'y', settings: {} });
  await b.set('rooms/WXYZ/queue/q1', { title: 'Vieja' });
  ok(await pruneRoomIfExpired(b, 'WXYZ'), 'sala vencida se elimina');
  ok((await b.get('rooms/WXYZ/meta')) === null, 'ya no queda meta de la sala vencida');
  ok((await b.get('rooms/WXYZ/queue/q1')) === null, 'ya no queda cola de la sala vencida');
  ok(!(await pruneRoomIfExpired(b, 'ABCD')), 'sala viva no se elimina');
}

console.log('Sala programada y pausa');
{
  const creada = 1_000_000;
  const fiesta = creada + 10 * DIA; // creada hoy, fiesta en 10 días
  ok(roomExpiresAt({ createdAt: creada, scheduledAt: fiesta }) === fiesta + ROOM_TTL_MS, 'programada vence 7 días después de su fecha, no de su creación');
  ok(!isRoomExpired({ createdAt: creada, scheduledAt: fiesta }, creada + 9 * DIA), 'a los 9 días sigue viva para la fiesta del día 10');
  ok(isScheduledPending({ scheduledAt: fiesta }), 'programada sin abrir está pendiente');
  ok(!isScheduledPending({ scheduledAt: fiesta, openedAt: fiesta }), 'al abrirla deja de estar pendiente');
  ok(!isScheduledPending({ createdAt: creada }), 'sala normal no está pendiente');
  ok(isPaused({ pausedAt: creada }) && !isPaused({ pausedAt: null }) && !isPaused({}), 'pausa se lee de pausedAt');
}
{
  const b = new LocalBackend();
  const t0 = b.now();
  const fiesta = t0 + 10 * DIA;
  await b.set('rooms/PROG/meta', { createdAt: t0, scheduledAt: fiesta, openedAt: null, expiresAt: fiesta + ROOM_TTL_MS, hostHash: 'x', settings: {} });
  await touchRoom(b, 'PROG');
  const meta = await b.get('rooms/PROG/meta');
  ok(meta.expiresAt === fiesta + ROOM_TTL_MS, 'reconectar no acorta la vida de la sala programada');
}

console.log(fallos ? `\n${fallos} fallos` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
