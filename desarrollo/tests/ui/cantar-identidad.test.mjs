// Prueba de identidad: mismo nombre, recuperar lugar, nombre repetido y regreso directo.
import { setupDom, wait, $, byText, click, typeInto, ok, finish, memoryStorage } from './harness.mjs';
import { LocalBackend } from '../../../karaoke/js/backend.js';

const storage = memoryStorage();
const { document } = await setupDom('cantar.html', '?sala=ZZ99', { storage });
const driver = new LocalBackend({ storage });
await driver.set('rooms/ZZ99/meta', { createdAt: Date.now(), hostHash: 'x', settings: {} });
await driver.set('rooms/ZZ99/people/p1', { name: 'Ana', joinedAt: 1, lastSeen: Date.now() });
await driver.push('rooms/ZZ99/queue', { pid: 'p1', name: 'Ana', songId: 's1', title: 'Mi canción', artist: 'X', addedAt: 1, status: 'queued', passes: 0 });
await import('../../../karaoke/js/cantar.js');
await wait(150);

console.log('Nombre repetido');
typeInto($('input[aria-label="Tu nombre"]'), '  ana  ');
click(byText('button', 'Entrar al karaoke'));
await wait(150);
ok(!!byText('h2', 'Ya hay un Ana en la sala'), 'detecta el nombre repetido sin importar mayúsculas ni espacios');
click(byText('button', 'Soy yo, recuperar mi lugar'));
await wait(200);
ok(JSON.parse(storage.getItem('karaoke.me.ZZ99')).pid === 'p1', 'recupera la identidad de Ana (mismo pid)');
click(document.getElementById('tab-lista'));
await wait(100);
ok(!!byText('.song .t', 'Mi canción'), 'recupera su lista de canciones pendientes');
ok(Object.keys(await driver.get('rooms/ZZ99/people')).length === 1, 'no se creó una persona duplicada');

finish();
