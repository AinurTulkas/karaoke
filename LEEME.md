# Karaoke Atik, versión 1

Karaoke web con cola de cantantes, letra sincronizada (también en el celular de quien canta), calificación de ejecución, marcador, duelos, reacciones y control del anfitrión.

## Qué trae esta carpeta

```
karaoke-v1/
  LEEME.md              esta guía
  karaoke/              LO QUE SE PUBLICA (va a atiktechmx.com/karaoke/)
    index.html          inicio: crear sala, entrar con código, laboratorio
    pantalla.html       pantalla grande (laptop o tele): letra, QR, cola, marcador
    cantar.html         página del celular
    prueba.html         laboratorio de micrófono (el prototipo anterior)
    css/ js/ libs/ data/ icons/  código, catálogo de 600 canciones, iconos
    manifest.webmanifest, sw.js  para instalar la app en el celular
    js/config.js        AQUÍ se pega la configuración de Firebase
  firebase/database.rules.json  reglas de la base de datos
  desarrollo/           pruebas automáticas (no se publican)
```

## Cómo funciona una noche

1. En la laptop abres `pantalla.html` y creas una sala. Aparece un **código de 4 letras y un QR**. Puedes **programarla** para una fecha y hora (por ejemplo el 24 a las 8:00 p. m.): compartes el QR desde hoy, los invitados apuntan canciones y los turnos se van armando; la sala se abre cuando el anfitrión toca **Abrir ahora** (también puede abrir antes). Una sala programada vence 7 días después de su fecha, no de su creación.
2. Cada invitado escanea el QR, escribe su nombre, busca canciones en el catálogo y las apunta. Desde su celular también puede tocar **Invitar** para mostrar el QR a quien quiera apuntarse. Si llega tarde, puede decir **a qué hora empieza a cantar** (por ejemplo 9:30 p. m.): sus canciones se suman a la cola a esa hora y se les asigna turno, sin brincarse a los demás.
3. La pantalla llama al siguiente cantante y dice su nombre. Su celular vibra y suena, con el botón **Estoy listo** y la opción **Pasar mi turno**.
4. Al empezar, la **letra se muestra en la laptop y en el celular de quien canta**, sincronizada con la música. El video queda en una esquina de la laptop.
5. Al terminar hay calificación, estrellas, el marcador de la noche, el **historial de las últimas 5 calificaciones** (en la pantalla grande y en la pestaña Marcador del celular) y, si otra persona ya cantó esa canción, el duelo.
6. Entre canciones el anfitrión puede tocar **Pausar** (en la pantalla o en el control de su celular): la cola y el marcador se conservan y nadie es llamado hasta tocar **Reanudar**.
7. Todos los demás celulares pueden mandar reacciones (una por segundo). Si varias personas aplauden a la vez, hay ovación.

Al terminar, el anfitrión cierra la sala desde **Reglas, Cerrar sala** en la pantalla: los invitados salen y la pantalla regresa al inicio. La sala no se borra al momento: se conserva **7 días** y solo el anfitrión puede reabrirla (con el mismo código, para invitar más gente); cada reconexión extiende su vida otros 7 días. Pasado el plazo sin reconexión, la sala se elimina al primer acceso o al reutilizarse su código.

Reglas que ya trae: máximo 2 canciones seguidas por persona (si nadie más espera, puede seguir), 3 canciones pendientes por persona, 60 segundos para decir "estoy listo", y pasar el turno recorre 2 lugares (hasta 2 pases por canción). Todo se cambia en el botón **Reglas** de la pantalla.

## 1. Probarlo hoy sin Firebase (modo local)

Sirve para ver todo funcionando en una sola computadora, con varias pestañas del mismo navegador (una hace de pantalla y las otras de celulares).

```
cd karaoke
npx serve .
```

1. Abre `http://localhost:3000/pantalla.html` en Chrome o Edge y toca **Crear sala nueva**.
2. En otra pestaña abre `http://localhost:3000/cantar.html?sala=CODIGO` (el código que aparece en la pantalla).
3. En el modo local no hay celulares reales: eso requiere Firebase (siguiente sección).

## 2. Conectar celulares reales con Firebase (plan gratuito)

1. Entra a https://console.firebase.google.com y crea un proyecto (puedes desactivar Google Analytics).
2. En **Compilación, Realtime Database**, toca **Crear base de datos** y elige **modo bloqueado**.
3. En la pestaña **Reglas**, pega el contenido de `firebase/database.rules.json` y publica.
4. En **Configuración del proyecto, Tus apps**, registra una app web (icono `</>`) y copia el objeto `firebaseConfig`.
5. Pégalo en `karaoke/js/config.js`, en el campo `firebase`. Debe incluir `databaseURL`. Si no aparece en el objeto, cópialo de la parte superior de la pestaña Datos de Realtime Database.

La configuración de Firebase para web no es un secreto. Lo que importa son las reglas.

Con este plan gratuito no hay costo para este uso. Hasta donde revisé en la página de precios de Firebase, la Realtime Database del plan gratuito permite 100 conexiones simultáneas y 1 GB almacenado. Una fiesta normal queda muy por debajo; confirma las cifras vigentes en esa página.

**Seguridad:** las reglas dejan leer y escribir las salas a cualquiera que conozca la dirección de tu base de datos. Para una fiesta familiar sin fines comerciales es razonable. Si algún día se comercializa, conviene agregar autenticación.

## 3. Opcional: buscar el video de karaoke automáticamente

Sin esto, la primera vez que toca una canción la pantalla pide pegar el enlace de YouTube (con un botón que abre la búsqueda). Ese enlace **se guarda para siempre**, así que cada canción se pega una sola vez y la siguiente vez ya suena sola.

Para que lo busque solo:

1. En Google Cloud Console habilita **YouTube Data API v3** y crea una llave de API.
2. Restríngela: **referentes HTTP** `https://atiktechmx.com/*` y **solo YouTube Data API v3**. Esto es obligatorio porque la llave queda a la vista en el repositorio.
3. Pégala en `youtubeApiKey` de `karaoke/js/config.js`.

Por defecto YouTube permite unas 100 búsquedas al día. No cuesta dinero: si se acaban, la pantalla vuelve a pedir el enlace.

## 4. Subirlo a GitHub y publicarlo en atiktechmx.com/karaoke

Si tu sitio vive en GitHub Pages (repositorio `AinurTulkas/web_atiktechmx`), publicar esta carpeta es copiarla dentro del repositorio. **Solo se copia la carpeta `karaoke/`**, no `desarrollo/` ni `firebase/`.

### Opción A: desde la web de GitHub (sin comandos)

1. Abre el repositorio en GitHub y entra a la carpeta raíz, donde está el `index.html` de tu sitio.
2. Toca **Add file, Upload files**.
3. Arrastra la carpeta `karaoke` completa (la de dentro de `karaoke-v1`).
4. Abajo escribe un mensaje, por ejemplo "Agrega karaoke", y toca **Commit changes**.

### Opción B: con git

```
git clone https://github.com/AinurTulkas/web_atiktechmx.git
cd web_atiktechmx
# copia aquí la carpeta karaoke (junto al index.html del sitio)
git add karaoke
git commit -m "Agrega karaoke"
git push
```

### Verificar

1. Espera uno o dos minutos y abre `https://atiktechmx.com/karaoke/`.
2. Si no aparece, revisa en **Settings, Pages** del repositorio de qué rama y carpeta publica. Si tu sitio se genera con alguna herramienta (por ejemplo Astro, Vite o Jekyll con carpeta `public` o `static`), la carpeta `karaoke` debe ir en esa carpeta de archivos estáticos.
3. Para actualizar después, reemplaza los archivos y haz otro commit. En el navegador usa **Ctrl+F5** para ver la versión nueva.

Si en lugar de GitHub Pages usas un hosting con cPanel o FTP, sube la carpeta `karaoke` completa a la carpeta pública del sitio. Funciona igual.

La dirección debe ser `https`: el navegador bloquea el micrófono en direcciones sin cifrado.

## 5. Antes de la fiesta: lista de revisión

1. Carga los dos micrófonos y conecta el receptor USB-C a la laptop.
2. Abre la pantalla en **Chrome o Edge** y crea la sala.
3. Toca **Micrófono, Modo calificación limpia**, activa el micrófono, deja **Canal del receptor** en Automático y toca **Calibrar con silencio** con la música de fondo sonando.
4. Pon la tele en **modo juego** y la salida de audio predeterminada de Windows en la que quieras que suene la música.
5. Toca **Pantalla completa**.
6. Prueba con tu celular: escanea el QR, apunta una canción, di "Estoy listo".

La voz amplificada sale con un retraso de unos 190 ms con tu kit de micrófonos, así que se oye como eco. Lo normal es dejarla apagada o muy baja, con algo de reverberación.

## Lo que todavía no incluye

- **Dúos** y **cambio de tono**: quedaron para después, como acordamos.
- **Calificar con el micrófono del celular:** hoy se califica con el micrófono conectado a la laptop. El modo con el celular como micrófono no está.
- **Avisos con el celular apagado o la página cerrada:** sin un servidor propio no se pueden mandar. Los avisos (sonido, vibración, notificación) funcionan mientras la página siga abierta, y la pantalla grande también dice el nombre.
- **La calificación mide ejecución, no la melodía exacta.** Es lo que acordamos para esta versión.
- **Sin letra sincronizada:** si la letra no se encuentra, la pantalla muestra el video grande con la letra del propio video.
- **Revisión visual:** probé la lógica con celulares y pantalla simulados, pero el diseño no lo pude ver en un navegador real. Si algo se ve mal, mándame una captura.

## Si algo falla

- **No suena la música:** el dueño del video puede haber bloqueado su reproducción fuera de YouTube. Toca **Cambiar video** y pega otro.
- **La letra va adelantada o atrasada:** el ajuste es **uno solo y compartido**. En la pantalla usa **Letra −0.5 s / +0.5 s** (o las teclas `[` y `]`); quien canta tiene un ajuste fino de 0.1 s en su celular. Cambiarlo en cualquiera de los dos lados mueve el coloreado en la laptop y en todos los celulares, y se guarda para la próxima vez que se cante esa canción.
- **La letra no aparece en el celular:** revisa que esté en la pestaña **Letra** y que la canción tenga letra sincronizada.
- **El celular no encuentra la sala:** revisa el código y que la pantalla esté en modo En línea (no "Modo local").
- **La calificación sale baja:** toca **Modo calificación limpia** y calibra el umbral de voz. Si el diagnóstico muestra eco, ruido o volumen automático activados, eso la baja.

## Pruebas automáticas

```
cd desarrollo
npm install
npm test
```
