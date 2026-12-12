// Dos personas con el mismo nombre: la segunda queda como "Ana 2".
import { setupDom, wait, $, byText, click, typeInto, ok, finish, memoryStorage } from './harness.mjs';
import { LocalBackend } from '../../../karaoke/js/backend.js';

const storage = memoryStorage();
await setupDom('cantar.html', '?sala=ZZ98', { storage });
const driver = new LocalBackend({ storage });
await driver.set('rooms/ZZ98/meta', { createdAt: Date.now(), hostHash: 'x', settings: {} });
await driver.set('rooms/ZZ98/people/p1', { name: 'Ana', joinedAt: 1, lastSeen: Date.now() });
await import('../../../karaoke/js/cantar.js');
await wait(150);
typeInto($('input[aria-label="Tu nombre"]'), 'Ana');
click(byText('button', 'Entrar al karaoke'));
await wait(150);
click(byText('button', 'Soy otra persona'));
await wait(200);
const people = Object.values(await driver.get('rooms/ZZ98/people')).map((p) => p.name).sort();
ok(JSON.stringify(people) === JSON.stringify(['Ana', 'Ana 2']), 'la segunda Ana queda como "Ana 2" (' + people.join(', ') + ')');
ok($('#meTag').textContent === 'Ana 2', 'la app muestra el nombre nuevo');
finish();
