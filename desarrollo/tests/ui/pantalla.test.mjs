// Prueba de la pantalla grande con celulares simulados: sala, turnos, video, letra, calificación, comandos y reacciones.
import { setupDom, installFakeYT, wait, $, $$, byText, click, typeInto, ok, finish, memoryStorage } from './harness.mjs';
import { LocalBackend } from '../../../karaoke/js/backend.js';
import { sha256hex } from '../../../karaoke/js/backend.js';

const storage = memoryStorage();
const LRC = '[00:02.00] Primera línea\n[00:06.00] Segunda línea\n[00:10.00] Tercera línea\n[00:14.00] Cuarta línea\n';
const { w, document } = await setupDom('pantalla.html', '', {
  storage,
  fetchRoutes: { 'lrclib.net/api/search': async () => [{ trackName: 'Nunca es suficiente', artistName: 'Los Ángeles Azules', duration: 200, instrumental: false, syncedLyrics: LRC, plainLyrics: 'x' }] },
});
installFakeYT(w);
await import('../../../karaoke/js/pantalla.js');
await wait(200);
const S = w.__karaoke;
const driver = new LocalBackend({ storage });

console.log('Sala');
ok($('#dlgStart').hasAttribute('open'), 'al abrir ofrece crear una sala');
typeInto($('#hostName'), 'Malthus');
click($('#btnCreate'));
await wait(300);
const code = $('#roomCode').textContent;
ok(/^[A-HJ-KM-NP-Z2-9]{4}$/.test(code), 'crea una sala con código de 4 caracteres (' + code + ')');
ok(!!$('#qr') && $('#qr').width > 100, 'dibuja el QR');
ok($('#roomUrl').textContent.includes('cantar.html?sala=' + code), 'el QR apunta a la página del celular con el código');
const meta = await driver.get('rooms/' + code + '/meta');
ok(meta.hostName === 'Malthus', 'la sala guarda el nombre del anfitrión');
ok(JSON.parse(storage.getItem('karaoke.hostRooms'))[0].code === code, 'la sala queda en Mis salas de este dispositivo');
ok($('#hostChip').textContent.includes('Malthus'), 'la pantalla muestra quién es el anfitrión');
ok(!!meta.hostHash && !JSON.stringify(meta).includes(storage.getItem('karaoke.host.' + code).replace(/"/g, '')), 'la clave del anfitrión no queda guardada en claro en la sala');
await driver.update('rooms/' + code + '/meta/settings', { resultSeconds: 1, readySeconds: 4 });
const hostKey = JSON.parse(storage.getItem('karaoke.host.' + code));

console.log('Cola');
await driver.set('rooms/' + code + '/people/ana', { name: 'Ana', joinedAt: 1, lastSeen: Date.now() });
await driver.set('rooms/' + code + '/people/beto', { name: 'Beto', joinedAt: 1, lastSeen: Date.now() });
const SONG = 'los-angeles-azules--nunca-es-suficiente';
const qa = await driver.push('rooms/' + code + '/queue', { pid: 'ana', name: 'Ana', songId: SONG, title: 'Nunca es suficiente', artist: 'Los Ángeles Azules', addedAt: 1, status: 'queued', passes: 0 });
const qb = await driver.push('rooms/' + code + '/queue', { pid: 'beto', name: 'Beto', songId: 'bronco--sergio-el-bailador', title: 'Sergio el bailador', artist: 'Bronco', addedAt: 2, status: 'queued', passes: 0 });
await wait(900);
let st = await driver.get('rooms/' + code + '/state');
ok(st.phase === 'waiting' && st.name === 'Ana', 'pasa solo al primero de la cola: Ana');
ok($('#overlay').textContent.includes('Ana') && !$('#overlay').hidden, 'la pantalla anuncia el turno de Ana');
await wait(500);
const lyr = await driver.get('rooms/' + code + '/lyrics');
ok(lyr && lyr.qid === qa && lyr.lines.length === 4 && lyr.lines[1][1] === 'Segunda línea', 'publica la letra sincronizada para los celulares');

console.log('Falta el video');
ok($('#overlay').textContent.includes('Falta el video de karaoke'), 'sin video guardado pide pegar el enlace');
typeInto($('#overlay input'), 'no es un enlace');
click(byText('#overlay button', 'Usar este video'));
ok($('#overlay').textContent.includes('No reconocí ese enlace'), 'rechaza un enlace inválido');
typeInto($('#overlay input'), 'https://youtu.be/UBMhCWyRhXU');
click(byText('#overlay button', 'Usar este video'));
await wait(300);
const res = await driver.get('resueltas/' + SONG);
ok(res && res.videoId === 'UBMhCWyRhXU', 'guarda el video para reutilizarlo la próxima vez');
ok(w.__yt.loaded === 'UBMhCWyRhXU', 'carga el video en el reproductor');

console.log('Estoy listo y canción');
S.engine.analyser = {}; // simula un micrófono activo
await driver.set('rooms/' + code + '/readyBy/' + qa, true);
await wait(600);
st = await driver.get('rooms/' + code + '/state');
ok(st.phase === 'starting', 'al decir "estoy listo" empieza la cuenta regresiva');
await wait(3600);
st = await driver.get('rooms/' + code + '/state');
ok(st.phase === 'singing', 'tras la cuenta regresiva suena el video y pasa a cantando');
w.__yt.t = 7.2;
await wait(1700);
const sync = await driver.get('rooms/' + code + '/sync');
ok(sync && sync.qid === qa && Math.abs(sync.t - 7.2) < 0.1 && sync.playing === true, 'publica la posición de la música para los celulares (t=' + (sync && sync.t) + ')');
ok($('#lyrics .lv-cur').textContent === 'Segunda línea', 'la pantalla resalta la línea correcta (' + $('#lyrics .lv-cur').textContent + ')');
// Simula cantar: notas firmes y variadas
const notas = [60, 62, 64, 65, 67, 69, 67, 65];
for (let i = 0; i < 700; i++) {
  const g = Math.floor(i / 20) % notas.length;
  const dentro = i % 20 < 17;
  S.engine.perf.push(0.025, { voiced: dentro, midi: dentro ? notas[g] + 0.08 : null });
}
const adj = byText('#btnOffPlus', 'Adelantar letra 0.5 s');
click(adj);
await wait(100);
ok(S.prepared.offset === 0.5, 'el anfitrión puede adelantar la letra medio segundo');
// Quien canta ajusta desde su celular: se aplica también en la laptop.
await driver.set('rooms/' + code + '/commands/off1', { type: 'offset', delta: 0.1, qid: qa, pid: 'ana', at: Date.now() });
await wait(400);
ok(S.prepared.offset === 0.6, 'el ajuste desde el celular del cantante se aplica en la laptop (' + S.prepared.offset + ')');
const syncOff = await driver.get('rooms/' + code + '/sync');
ok(syncOff && syncOff.offset === 0.6, 'el ajuste compartido se publica a los celulares');
ok((await driver.get('resueltas/' + SONG)).offset === 0.6, 'el ajuste compartido se guarda para la próxima vez');
await driver.set('rooms/' + code + '/commands/off2', { type: 'offset', delta: 0.1, qid: qa, pid: 'beto', at: Date.now() });
await wait(400);
ok(S.prepared.offset === 0.6, 'quien no está cantando no mueve la letra');
w.__yt.t = 15;
w.__yt.emit(0); // el video termina
await wait(600);
const hist = Object.values((await driver.get('rooms/' + code + '/history')) || {});
ok(hist.length === 1 && hist[0].pid === 'ana' && hist[0].score > 60, 'guarda la calificación en el historial (' + (hist[0] && hist[0].score) + ')');
st = await driver.get('rooms/' + code + '/state');
ok(st.phase === 'result' && st.score === hist[0].score, 'muestra el resultado');
ok($('#overlay').textContent.includes(String(hist[0].score)), 'la pantalla enseña la calificación');
ok($('#boardList').textContent.includes('Ana') && $('#boardList').textContent.includes(String(hist[0].score)), 'entra al marcador con su nombre y calificación');
ok($('#boardList').textContent.includes('Nunca es suficiente'), 'el marcador dice con qué canción se logró');
ok((await driver.get('resueltas/' + SONG)).offset === 0.6, 'guarda el ajuste de la letra para la próxima vez');
ok((await driver.get('rooms/' + code + '/sync')) === null, 'limpia la sincronía al terminar');

console.log('Siguiente turno y tiempo agotado');
await wait(3000);
st = await driver.get('rooms/' + code + '/state');
ok(['waiting', 'idle'].includes(st.phase) && (st.name === 'Beto' || st.phase === 'idle'), 'pasa a Beto');
await wait(5200);
const itemB = await driver.get('rooms/' + code + '/queue/' + qb);
ok(itemB.passes >= 1 && itemB.holdSlots === 2, 'si Beto no responde a tiempo, pasa su turno automáticamente (pases: ' + itemB.passes + ')');

console.log('Comandos');
st = await driver.get('rooms/' + code + '/state');
if (st.phase !== 'waiting') await wait(1500);
st = await driver.get('rooms/' + code + '/state');
const cmdId = 'c' + Date.now();
await driver.set('rooms/' + code + '/commands/' + cmdId, { type: 'skip', qid: st.qid, sig: 'firma-falsa', at: Date.now() });
await wait(500);
let st2 = await driver.get('rooms/' + code + '/state');
ok(st2.phase === st.phase && st2.qid === st.qid, 'ignora un comando sin firma válida');
const id2 = 'd' + Date.now();
const sig = await sha256hex(hostKey + ':' + id2 + ':skip:' + st.qid);
await driver.set('rooms/' + code + '/commands/' + id2, { type: 'skip', qid: st.qid, sig, at: Date.now() });
await wait(500);
const itemB2 = await driver.get('rooms/' + code + '/queue/' + st.qid);
ok(itemB2 && itemB2.status === 'skipped', 'ejecuta un comando firmado (saltar)');
ok((await driver.get('rooms/' + code + '/commands')) === null, 'borra los comandos ya procesados');

console.log('Reacciones y ovación');
for (const p of ['p1', 'p2', 'p3']) await driver.set('rooms/' + code + '/people/' + p, { name: p.toUpperCase(), joinedAt: 1, lastSeen: Date.now() });
const t0 = Date.now();
await driver.push('rooms/' + code + '/reactions', { pid: 'p1', name: 'P1', kind: 'emoji', v: '🔥', at: t0 });
await driver.push('rooms/' + code + '/reactions', { pid: 'p2', name: 'P2', kind: 'text', v: '¡Bravo!', at: t0 + 100 });
await wait(150);
ok($$('.floater').length === 2, 'las reacciones flotan en la pantalla (' + $$('.floater').length + ')');
await driver.push('rooms/' + code + '/reactions', { pid: 'p3', name: 'P3', kind: 'emoji', v: '👏', at: t0 + 200 });
await wait(200);
ok(!!$('.ovation') || $$('.confetti').length > 0, 'con 3 personas reaccionando a la vez hay ovación');
ok($$('.floater')[1].textContent.includes('¡Bravo!'), 'las reacciones de texto muestran el mensaje y el nombre');
finish();
