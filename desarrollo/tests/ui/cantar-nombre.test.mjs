// Prueba: al entrar siempre se confirma el nombre, aunque haya identidad guardada.
import { setupDom, wait, $, byText, click, ok, finish, memoryStorage } from './harness.mjs';
import { LocalBackend } from '../../../karaoke/js/backend.js';

const storage = memoryStorage();
storage.setItem('karaoke.me.ZZ97', JSON.stringify({ pid: 'p1', name: 'Ana' }));
storage.setItem('karaoke.lastName', JSON.stringify('Ana'));
await setupDom('cantar.html', '?sala=ZZ97', { storage });
const driver = new LocalBackend({ storage });
await driver.set('rooms/ZZ97/meta', { createdAt: Date.now(), hostHash: 'x', settings: {} });
await driver.set('rooms/ZZ97/people/p1', { name: 'Ana', joinedAt: 1, lastSeen: Date.now() });
await import('../../../karaoke/js/cantar.js');
await wait(150);

console.log('Confirmar nombre al entrar');
const input = $('input[aria-label="Tu nombre"]');
ok(!!input, 'pide confirmar el nombre aunque ya entró antes en este celular');
ok(input && input.value === 'Ana', 'el nombre guardado viene precargado');
click(byText('button', 'Entrar al karaoke'));
await wait(200);
ok($('#meTag').textContent === 'Ana', 'entra con su nombre confirmado');
ok(Object.keys(await driver.get('rooms/ZZ97/people')).length === 1, 'no se crea una persona duplicada al confirmar');

finish();
