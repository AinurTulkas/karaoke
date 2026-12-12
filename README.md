# Karaoke Atik 🎤

Aplicación de karaoke para pantalla grande y celular, de **Atik Tech**.

En vivo: **https://atiktechmx.com/karaoke/**

## Qué hace

- **Pantalla grande** (`karaoke/pantalla.html`): letra sincronizada que se va coloreando, video de YouTube en una esquina, código QR con clave de 4 letras para entrar, cola de cantantes y marcador de la noche.
- **Celular** (`karaoke/cantar.html`): se entra con el QR, se busca entre las **600 canciones** del catálogo (con etiqueta de contenido explícito), se ve la cola, el marcador, los duelos y las reacciones. La letra se abre sola en el celular de quien canta, con ajuste fino de 0.1 s.
- **Turnos justos**: máximo 2 canciones seguidas por persona, aviso cuando faltan 2 turnos, cronómetro de «estoy listo» y pase de turno (se recorre 2 lugares, hasta 2 pases).
- **Anfitrión**: botón de reglas, control desde su celular con un QR aparte (comandos firmados) y ajuste de la letra con las teclas `[` y `]`.
- Cada video que se pega se guarda en el catálogo. Reacciones: una por segundo por celular; 3 aplausos a la vez = ovación.

## Estructura del repo

| Carpeta | Qué es |
|---|---|
| `karaoke/` | La app publicable (HTML, CSS y JS sin compilación). Es lo que se sirve en atiktechmx.com/karaoke/. |
| `desarrollo/` | Pruebas automáticas (no se publica). |
| `firebase/` | Reglas de la base de datos de Firebase. |
| `LEEME.md` | Guía paso a paso de instalación y uso. |

## Puesta en marcha

1. Sirve la carpeta `karaoke/` en cualquier hosting estático (así está en atiktechmx.com/karaoke/).
2. Sin configurar nada, funciona en **modo local**: solo entre pestañas del mismo navegador.
3. Para celulares reales se necesita **Firebase** (plan gratuito): crear el proyecto, activar Realtime Database en modo bloqueado, pegar las reglas de `firebase/database.rules.json` y poner la configuración en `karaoke/js/config.js`.
4. La llave de YouTube es opcional; si se usa, debe restringirse al dominio donde se publica.

El detalle completo está en [`LEEME.md`](LEEME.md).

## Pendiente

Dúos, cambio de tono, calificación con el micrófono del celular y avisos con la página cerrada.

Las salas se conservan 7 días desde el último cierre o reconexión (solo el anfitrión puede reabrir una sala cerrada). A futuro: plan de bajo costo para el anfitrión (quizá 2 dólares) para guardar el historial de duelos y salas en la nube por más tiempo.
