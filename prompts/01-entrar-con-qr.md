# Spec: entrar a una sala con QR

Quiero una spec para que cualquier persona entre a una sala de Cloud Royale escaneando un código QR con su celular, sin escribir la dirección ni el código de la sala.

La usaremos en una feria: alguien crea la sala en un portátil, el público escanea la pantalla, escribe su nombre y queda dentro.

## Cómo quiero que trabajes

1. Lee `.kiro/steering/`, `README.md` y los archivos citados abajo antes de escribir nada.
2. Crea `.kiro/specs/entrar-con-qr/requirements.md` con historias de usuario y criterios de aceptación en notación EARS. Detente y espera mi aprobación.
3. Crea `design.md` en la misma carpeta. Detente y espera mi aprobación.
4. Crea `tasks.md` con tareas pequeñas, cada una ligada a sus requisitos. Detente y espera mi aprobación.
5. Implementa las tareas de una en una y ejecuta las pruebas después de cada una.

Escribe la spec y los textos de la interfaz en español. Si algo de este mensaje contradice el código, dímelo en lugar de suponerlo.

## Cómo funciona hoy

- `src/components/LobbyScreen.tsx` muestra el código de la sala y un botón para copiarlo con `navigator.clipboard`. Ese botón no funciona cuando el juego se abre por HTTP desde una IP, y no avisa del fallo.
- `src/components/TitleScreen.tsx` tiene el diálogo «Unirse a una sala», que pide el código. El nombre del jugador se escribe fuera de ese diálogo, en el menú principal, y por defecto es uno aleatorio como `Nova1234`.
- `src/App.tsx` ya lee un parámetro de la URL, `?autostart=1`. Sigue funcionando igual después de este cambio.
- `generateRoomCode()` en `shared/rules.ts` crea códigos de seis caracteres con el alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.
- `joinRoom()` en `server/game/roomManager.ts` ya devuelve mensajes claros si la sala no existe, está llena o ya empezó.

## Qué debe hacer

**En la sala de espera**
- Mostrar un QR con el enlace `<origen actual>/?sala=<CÓDIGO>`, junto al código de seis caracteres.
- El QR se lee desde otro celular a un metro de la pantalla: fondo blanco, margen libre alrededor y tamaño suficiente en el portátil. En pantallas pequeñas se abre con un botón «Mostrar QR».
- Un botón «Copiar enlace» que también funcione por HTTP. Si el navegador no permite copiar, muestra el enlace seleccionado para copiarlo a mano.
- Si el juego está abierto en `localhost` o `127.0.0.1`, avisar de que ese QR no sirve en otros equipos y de que hay que abrir el juego con la IP de la red.

**Al abrir el enlace**
- Mostrar directamente el diálogo para unirse, con el código ya puesto y un campo para el nombre dentro del mismo diálogo.
- No entrar sola: la persona confirma su nombre y pulsa «Entrar».
- Aceptar el código en minúsculas. Si no tiene un formato válido, mostrar el menú normal con un aviso breve.
- Si la sala no existe, está llena o ya empezó, mostrar el mensaje del servidor y dejar a mano la opción de jugar en línea.
- Quitar `sala` de la URL al entrar o al cerrar el diálogo, sin tocar los demás parámetros, para que recargar la página no repita el proceso.

## Límites

- El QR se genera en el navegador. No uses servicios externos, porque el juego debe funcionar sin internet.
- Puedes añadir una sola dependencia pequeña y mantenida para dibujar el QR, compatible con React 19. Justifica la elección en el diseño y actualiza `package-lock.json`, porque el Dockerfile usa `npm ci`.
- No cambies el servidor, los eventos de Socket.IO ni las reglas de la partida.
- Los jugadores que entran por QR siguen marcando «Estoy listo» como los demás.

## Pruebas

- Pon en funciones puras la creación del enlace y la lectura del código desde la URL, y pruébalas con `node:test`: minúsculas, código inválido, parámetro ausente, otros parámetros presentes y detección de `localhost`.
- El script `test` de `package.json` enumera los archivos uno por uno. Añade ahí el nuevo archivo de pruebas.
- Deben seguir pasando `npm test`, `npm run lint`, `npm run build` y `npm run test:network`.

## Fuera de alcance

Cuentas de usuario, enlaces que caducan, HTTPS, pantalla de espectadores y cambios en el despliegue.

## Está terminado cuando

Dos celulares en la misma red escanean el QR de una sala creada en el portátil, escriben su nombre, aparecen en la lista de jugadores y la partida empieza con los tres.

Empieza por `requirements.md`.
