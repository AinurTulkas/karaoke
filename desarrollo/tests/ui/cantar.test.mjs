// Prueba del celular: entrar, buscar, apuntar, turno, pasar, letra sincronizada y reacciones.
import { setupDom, wait, $, $$, byText, click, typeInto, ok, finish, memoryStorage } from './harness.mjs';
import { LocalBackend, genKey } from '../../../karaoke/js/backend.js';

const storage = memoryStorage();
const { w, document } = await setupDom('cantar.html', '?sala=TEST', { storage });
const driver = new LocalBackend({ storage }); // hace de "pantalla" y de otros celulares
await driver.set('rooms/TEST/meta', { createdAt: Date.now(), hostHash: 'x', settings: { maxPending: 3, passSpots: 2, maxPasses: 2, maxConsecutive: 2, explicit: 'etiqueta' } });
await driver.set('rooms/TEST/people/beto', { name: 'Beto', joinedAt: 1, lastSeen: Date.now() });

await import('../../../karaoke/js/cantar.js');
await wait(150);

console.log('Entrar');
ok(!!byText('h2', '¿Cómo te llamas?'), 'pide el nombre');
typeInto($('input[aria-label="Tu nombre"]'), 'Ana');
click(byText('button', 'Entrar al karaoke'));
await wait(150);
const people = await driver.get('rooms/TEST/people');
const ana = Object.entries(people).find(([, p]) => p.name === 'Ana');
ok(!!ana, 'Ana quedó registrada en la sala');
ok($('#meTag').textContent === 'Ana' && !$('#tabs').hidden, 'se ve la app con sus pestañas');
ok(JSON.parse(storage.getItem('karaoke.me.TEST')).pid === ana[0], 'guarda su identidad para volver');

console.log('Buscar y apuntar');
typeInto($('#q'), 'nunca es suficiente');
await wait(50);
const row = $$('.song').find((e) => e.textContent.includes('Nunca es suficiente'));
ok(!!row && row.textContent.includes('Natalia Lafourcade'), 'encuentra la canción y muestra el dueto');
click(row.querySelector('button'));
await wait(100);
let queue = await driver.get('rooms/TEST/queue');
ok(Object.values(queue).length === 1 && Object.values(queue)[0].pid === ana[0], 'la canción quedó en la cola con su nombre');
typeInto($('#q'), 'tu carcel');
await wait(50);
click($$('.song').find((e) => e.textContent.includes('Tu cárcel')).querySelector('button'));
await wait(50);
typeInto($('#q'), 'azul');
await wait(50);
click($$('.song button')[0]);
await wait(50);
typeInto($('#q'), 'ojitos');
await wait(50);
click($$('.song button')[0]);
await wait(100);
queue = await driver.get('rooms/TEST/queue');
ok(Object.values(queue).length === 3, 'el límite de 3 pendientes impide agregar la cuarta');
typeInto($('#q'), 'tu carcel');
await wait(50);
ok($$('.song').find((e) => e.textContent.includes('Tu cárcel')).textContent.includes('En tu lista'), 'marca las que ya están en su lista');

console.log('Duelo: otra persona ya la cantó');
await driver.push('rooms/TEST/history', { pid: 'beto', name: 'Beto', songId: Object.values(queue)[0].songId, title: 'Nunca es suficiente', score: 77, at: Date.now() - 1000 });
await wait(100);
typeInto($('#q'), 'nunca es suficiente');
await wait(50);
ok($$('.song').find((e) => e.textContent.includes('Nunca es suficiente')).textContent.includes('Beto sacó 77'), 'avisa que Beto sacó 77 en esa canción');

console.log('Aviso de turno cercano');
const first = Object.entries(queue).sort((a, b) => a[1].addedAt - b[1].addedAt)[0];
ok(!!byText('.banner.soon h2', 'siguiente'), 'avisa que es el siguiente (primero en la cola)');

console.log('Es mi turno');
const deadline = Date.now() + 60000;
await driver.update('rooms/TEST', { ['queue/' + first[0] + '/status']: 'current', state: { phase: 'waiting', qid: first[0], pid: ana[0], name: 'Ana', title: 'Nunca es suficiente', artist: 'Los Ángeles Azules', deadline } });
await wait(200);
ok(!!byText('h2', '¡Es tu turno!'), 'aparece "¡Es tu turno!"');
ok(!!byText('button', 'Estoy listo') && !!byText('button', 'Pasar mi turno'), 'botones Estoy listo y Pasar mi turno');
ok(document.getElementById('view-letra').hidden === false, 'salta solo a la pestaña Letra');
ok($('#reactFab').hidden === true, 'quien canta no puede reaccionar');
click(byText('button', 'Estoy listo'));
await wait(100);
ok((await driver.get('rooms/TEST/readyBy/' + first[0])) === true, 'Estoy listo queda registrado para la pantalla');
click(byText('button', 'Pasar mi turno'));
await wait(100);
const cmds = await driver.get('rooms/TEST/commands');
ok(cmds && Object.values(cmds)[0].type === 'pass' && Object.values(cmds)[0].pid === ana[0], 'Pasar mi turno manda el comando a la pantalla');

console.log('Letra sincronizada con la laptop');
await driver.set('rooms/TEST/lyrics', { qid: first[0], lines: [[1, 'Primera línea'], [5, 'Segunda línea'], [9, 'Tercera línea'], [14, 'Cuarta línea']], offset: 0 });
await driver.update('rooms/TEST', { state: { phase: 'singing', qid: first[0], pid: ana[0], name: 'Ana', title: 'Nunca es suficiente', artist: 'x', startedAt: Date.now() } });
await driver.set('rooms/TEST/sync', { qid: first[0], t: 5.5, at: Date.now(), playing: false, offset: 0 });
await wait(400);
const cur = $('#phoneLyrics .lv-cur');
ok(cur && cur.textContent === 'Segunda línea', 'con la música en 5.5 s resalta "Segunda línea" (' + (cur && cur.textContent) + ')');
ok($('#phoneLyrics .lv-next').textContent === 'Tercera línea', 'muestra la siguiente línea');
{
  const words = [...document.querySelectorAll('#phoneLyrics .lv-cur .lv-word')];
  ok(words.length === 2 && words[0].classList.contains('partial') && !words[1].classList.contains('sung') && !words[1].classList.contains('partial'), 'colorea palabra por palabra: la segunda palabra aún no se pinta');
}
await driver.set('rooms/TEST/sync', { qid: first[0], t: 9.4, at: Date.now(), playing: false, offset: 0 });
await wait(300);
ok($('#phoneLyrics .lv-cur').textContent === 'Tercera línea', 'al avanzar la música cambia a "Tercera línea"');
await driver.set('rooms/TEST/sync', { qid: first[0], t: 2, at: Date.now() - 4000, playing: true, offset: 0 });
await wait(300);
ok($('#phoneLyrics .lv-cur').textContent === 'Segunda línea', 'con la música sonando compensa el retraso de la red (2 s + 4 s = 6 s)');
await driver.set('rooms/TEST/sync', { qid: first[0], t: 8.5, at: Date.now(), playing: false, offset: 1 });
await wait(300);
ok($('#phoneLyrics .lv-cur').textContent === 'Tercera línea', 'el desfase de +1 s fijado por el anfitrión se aplica (8.5 + 1 = 9.5)');
await driver.set('rooms/TEST/live', { qid: first[0], score: 64, st: 'green', at: Date.now() });
await wait(200);
ok(!!byText('.live-bar', '64'), 'muestra el puntaje parcial en vivo');

console.log('Resultado');
await driver.update('rooms/TEST', { state: { phase: 'result', qid: first[0], pid: ana[0], name: 'Ana', title: 'Nunca es suficiente', score: 88, msg: 'Qué nivel.', duel: { tipo: 'gana', texto: 'Superaste a Beto en esta canción (77).' }, until: Date.now() + 9000 } });
await wait(200);
ok(!!byText('.me-score', '88'), 've su calificación');
ok(!!byText('p', 'Superaste a Beto'), 've el mensaje del duelo');

console.log('Reacciones');
await driver.update('rooms/TEST', { state: { phase: 'idle' } });
await wait(150);
ok($('#reactFab').hidden === false, 'cualquiera que no canta puede reaccionar');
click($('#reactFab'));
click($$('#reactSheet button[data-r]')[1]);
click($$('#reactSheet button[data-r]')[2]);
await wait(100);
const reacts = await driver.get('rooms/TEST/reactions');
ok(Object.keys(reacts || {}).length === 1, 'solo cuenta una reacción por segundo por celular');
const r = Object.values(reacts)[0];
ok(r.pid === ana[0] && r.kind === 'emoji', 'la reacción trae quién la mandó');

finish();
