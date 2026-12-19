# Requirements Document

## Introduction

Esta función permite que cualquier persona entre a una sala de Cloud Royale escaneando un código QR con su celular, sin escribir la dirección del juego ni el código de la sala. El caso de uso es una feria: el anfitrión crea una sala en un portátil, el público escanea la pantalla, escribe su nombre y queda dentro de la sala de espera.

El cambio afecta solo al cliente web. No modifica el servidor, los eventos de Socket.IO ni las reglas de la partida. El QR se genera en el navegador, sin servicios externos, porque el juego debe funcionar sin internet.

## Glossary

- **Cloud Royale**: la aplicación web del juego (cliente React) que se ejecuta en el navegador.
- **Servidor**: el servidor Node.js con Socket.IO del juego. Esta función no lo modifica.
- **Sala de espera**: la pantalla `LobbyScreen` que ve cada jugador antes de que empiece la partida.
- **Anfitrión**: el jugador que creó la sala.
- **Código de sala**: texto de seis caracteres tomado del alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, generado por `generateRoomCode()`.
- **Código válido**: texto de exactamente seis caracteres, todos del alfabeto del código de sala, sin distinguir mayúsculas de minúsculas.
- **Origen actual**: el esquema, el nombre de host y el puerto con los que el navegador tiene abierto el juego (`window.location.origin`).
- **Enlace de sala**: la dirección `<origen actual>/?sala=<CÓDIGO>`, con el código en mayúsculas y sin otros parámetros.
- **Código QR**: la imagen que codifica el enlace de sala, dibujada en el navegador.
- **Diálogo de unión**: el diálogo «Unirse a una sala» de `TitleScreen`.
- **Parámetro sala**: el parámetro `sala` de la cadena de consulta de la URL.
- **Pantalla pequeña**: ventana del navegador con un ancho menor de 640 píxeles CSS.
- **Dirección local**: un nombre de host igual a `localhost` o `127.0.0.1`.
- **Mensaje del servidor**: el texto de error que devuelve `joinRoom()` cuando la sala no existe, está llena o ya empezó.

## Requirements

### Requirement 1: QR en la sala de espera

**User Story:** Como anfitrión en una feria, quiero que la sala de espera muestre un QR junto al código, para que el público entre escaneando mi pantalla.

#### Acceptance Criteria

1. WHILE the Sala de espera shows a sala with estado `waiting` and the viewport is not a Pantalla pequeña, THE Cloud Royale SHALL display a Código QR that encodes the Enlace de sala of that sala.
2. WHILE the Código QR is displayed, THE Cloud Royale SHALL display the Código de sala of six characters next to it.
3. THE Cloud Royale SHALL build the Enlace de sala from the Origen actual, the path `/` and the Parámetro sala set to the Código de sala in uppercase.
4. THE Cloud Royale SHALL generate the Código QR in the browser without requesting any resource from an external service.
5. WHEN the sala leaves the estado `waiting`, THE Cloud Royale SHALL stop displaying the Código QR.

### Requirement 2: QR legible a un metro

**User Story:** Como persona del público, quiero poder leer el QR desde mi celular a un metro de la pantalla, para entrar sin acercarme al portátil.

#### Acceptance Criteria

1. THE Cloud Royale SHALL draw the Código QR with dark modules on a white background.
2. THE Cloud Royale SHALL leave a white margin of at least four modules on every side of the Código QR.
3. WHILE the Código QR is displayed on a screen that is not a Pantalla pequeña, THE Cloud Royale SHALL render the Código QR with a side of at least 256 píxeles CSS, margin included.
4. THE Cloud Royale SHALL keep the white background and the margin of the Código QR regardless of the color theme of the Sala de espera.

### Requirement 3: Mostrar el QR en pantallas pequeñas

**User Story:** Como anfitrión con un celular o una ventana estrecha, quiero abrir el QR con un botón, para que la sala de espera siga siendo usable en pantallas pequeñas.

#### Acceptance Criteria

1. WHILE the viewport is a Pantalla pequeña, THE Cloud Royale SHALL hide the Código QR and display a button labeled «Mostrar QR».
2. WHEN the user presses «Mostrar QR», THE Cloud Royale SHALL display the Código QR in a dialog with a button to close it.
3. WHILE the viewport is a Pantalla pequeña, THE Cloud Royale SHALL keep the Código de sala visible in the Sala de espera.
4. WHEN the viewport changes from a Pantalla pequeña to a larger one, THE Cloud Royale SHALL display the Código QR in the Sala de espera and close the dialog of the Código QR.

### Requirement 4: Copiar el enlace sin HTTPS

**User Story:** Como anfitrión, quiero copiar el enlace de la sala aunque el juego esté abierto por HTTP desde una IP, para enviarlo a quien no pueda escanear.

#### Acceptance Criteria

1. THE Cloud Royale SHALL display in the Sala de espera a button labeled «Copiar enlace».
2. WHEN the user presses «Copiar enlace» and the browser allows writing to the clipboard, THE Cloud Royale SHALL copy the Enlace de sala and show the confirmation «Enlace copiado».
3. WHEN the user presses «Copiar enlace» and `navigator.clipboard` is not available, THE Cloud Royale SHALL copy the Enlace de sala using a method that works on pages opened over HTTP from an IP address.
4. IF the browser does not allow copying the Enlace de sala by any method, THEN THE Cloud Royale SHALL display the Enlace de sala in a read-only text field with its content selected and a message asking the user to copy it by hand.
5. IF copying the Enlace de sala fails, THEN THE Cloud Royale SHALL tell the user that the copy failed.

### Requirement 5: Aviso de dirección local

**User Story:** Como anfitrión que abrió el juego en el mismo portátil, quiero que me avisen cuando el QR no servirá en otros equipos, para abrir el juego con la IP de la red.

#### Acceptance Criteria

1. WHILE the Origen actual has a Dirección local, THE Cloud Royale SHALL display next to the Código QR a warning that the QR does not work on other devices.
2. WHILE the warning is displayed, THE Cloud Royale SHALL state in the warning that the game must be opened with the IP address of the network.
3. WHILE the Origen actual does not have a Dirección local, THE Cloud Royale SHALL NOT display the warning.
4. WHILE the Origen actual has a Dirección local, THE Cloud Royale SHALL keep displaying the Código QR and the Enlace de sala.

### Requirement 6: Abrir el enlace muestra el diálogo de unión

**User Story:** Como persona que escaneó el QR, quiero ver directamente el diálogo para unirme con el código ya puesto, para solo tener que escribir mi nombre.

#### Acceptance Criteria

1. WHEN Cloud Royale loads with a Parámetro sala whose value is a Código válido and the URL has no parámetro `autostart` with value `1`, THE Cloud Royale SHALL display the Diálogo de unión.
2. WHEN the Diálogo de unión is displayed from a Parámetro sala, THE Cloud Royale SHALL fill the code field with the Código de sala in uppercase.
3. WHEN the Diálogo de unión is displayed from a Parámetro sala, THE Cloud Royale SHALL display inside the dialog a field labeled «Tu nombre».
4. THE Cloud Royale SHALL accept a Código válido written in lowercase in the Parámetro sala.
5. WHEN Cloud Royale loads with a Parámetro sala, THE Cloud Royale SHALL NOT join the sala before the user presses «Entrar».

### Requirement 7: Confirmar el nombre y entrar

**User Story:** Como persona que escaneó el QR, quiero confirmar mi nombre y pulsar «Entrar», para controlar cuándo y con qué nombre aparezco en la sala.

#### Acceptance Criteria

1. WHILE the Diálogo de unión is displayed from a Parámetro sala, THE Cloud Royale SHALL keep the button «Entrar» disabled until the name field contains at least two characters after removing surrounding spaces.
2. WHEN the user presses «Entrar» with a name of at least two characters, THE Cloud Royale SHALL authenticate the user as guest with that name and request to join the sala with the Código de sala of the dialog.
3. WHEN the join request succeeds, THE Cloud Royale SHALL show the Sala de espera with the user in the list of players.
4. THE Cloud Royale SHALL limit the name field of the Diálogo de unión to 18 characters.
5. WHILE the join request is in progress, THE Cloud Royale SHALL disable «Entrar» and show the text «Entrando…».

### Requirement 8: Enlace con código no válido

**User Story:** Como persona con un enlace mal copiado, quiero ver el menú normal con un aviso, para saber que el enlace no sirve y poder seguir jugando.

#### Acceptance Criteria

1. IF the Parámetro sala is present and its value is not a Código válido, THEN THE Cloud Royale SHALL display the main menu of `TitleScreen` and a brief warning that the link of the sala is not valid.
2. IF the Parámetro sala is present with an empty value, THEN THE Cloud Royale SHALL display the main menu and the same warning as for an invalid value.
3. IF the Parámetro sala is not present, THEN THE Cloud Royale SHALL display the main menu without a warning about the link and without the Diálogo de unión.
4. IF the Parámetro sala is not a Código válido, THEN THE Cloud Royale SHALL NOT display the Diálogo de unión.

### Requirement 9: Sala no disponible

**User Story:** Como persona que llega a una sala que ya no está disponible, quiero leer el motivo y tener a mano otra opción, para no quedarme bloqueado.

#### Acceptance Criteria

1. IF the Servidor rejects the join request because the sala does not exist, is full or has already started, THEN THE Cloud Royale SHALL display the Mensaje del servidor inside the Diálogo de unión.
2. IF the Servidor rejects the join request, THEN THE Cloud Royale SHALL display in the Diálogo de unión a button labeled «Jugar en línea».
3. WHEN the user presses «Jugar en línea», THE Cloud Royale SHALL close the Diálogo de unión and search for an open sala with the name of the dialog, using the same flow as the mode «En línea» of the main menu.
4. IF the Servidor does not respond to the join request, THEN THE Cloud Royale SHALL display in the Diálogo de unión the error message that the existing client code produces for that failure and keep «Entrar» enabled.
5. IF the Servidor rejects the join request, THEN THE Cloud Royale SHALL keep the name and the Código de sala in the Diálogo de unión.

### Requirement 10: Limpiar la URL

**User Story:** Como persona que recarga la página, quiero que el enlace no repita el proceso de entrada, para no volver a ver el diálogo sin querer.

#### Acceptance Criteria

1. WHEN the join request from the Diálogo de unión succeeds, THE Cloud Royale SHALL remove the Parámetro sala from the URL.
2. WHEN the user closes the Diálogo de unión that was displayed from a Parámetro sala, THE Cloud Royale SHALL remove the Parámetro sala from the URL.
3. WHEN Cloud Royale removes the Parámetro sala, THE Cloud Royale SHALL keep every other parameter of the URL and its value, the path and the fragment.
4. WHEN Cloud Royale removes the Parámetro sala, THE Cloud Royale SHALL NOT add an entry to the browser history and SHALL NOT reload the page.
5. IF the Parámetro sala is not a Código válido, THEN THE Cloud Royale SHALL remove the Parámetro sala from the URL after displaying the warning.

### Requirement 11: Mismo flujo que los demás jugadores

**User Story:** Como organizador de la feria, quiero que quienes entran por QR sigan el mismo flujo que los demás jugadores, para que el QR no cambie las reglas de la partida.

#### Acceptance Criteria

1. WHEN a player joins through the Diálogo de unión from a Parámetro sala, THE Cloud Royale SHALL show the player as «ESPERANDO» until the player presses «Estoy listo».
2. THE Cloud Royale SHALL use the existing event `room:join` and the existing functions `authenticateGuest` and `emitJoinRoom` to join a sala from the Diálogo de unión.
3. WHEN Cloud Royale loads with the parámetro `autostart` with value `1`, THE Cloud Royale SHALL start the training match as it does before this change, regardless of the Parámetro sala.
4. WHEN the user opens the Diálogo de unión from the button «Unirse con código» of the main menu, THE Cloud Royale SHALL keep the behavior it has before this change.
5. THE Cloud Royale SHALL keep every file in `server/` and every event of Socket.IO without changes.

### Requirement 12: Funciones puras y pruebas

**User Story:** Como desarrollador, quiero que la creación del enlace y la lectura de la URL sean funciones puras con pruebas, para verificar la lógica sin abrir un navegador.

#### Acceptance Criteria

1. THE Cloud Royale SHALL provide a pure function that builds the Enlace de sala from an origin and a Código de sala.
2. THE Cloud Royale SHALL provide a pure function that reads the Parámetro sala from a URL search string and returns a Código válido in uppercase or a result that distinguishes absence from invalidity.
3. THE Cloud Royale SHALL provide a pure function that removes the Parámetro sala from a URL and keeps every other component.
4. THE Cloud Royale SHALL provide a pure function that tells whether a hostname is a Dirección local.
5. THE Cloud Royale SHALL cover those functions with tests run by `node:test` that include a code in lowercase, an invalid code, an absent parameter, other parameters present and the detection of `localhost` and `127.0.0.1`.
6. THE Cloud Royale SHALL list the new test file in the script `test` of `package.json`.
7. WHEN the work is complete, THE Cloud Royale SHALL pass `npm test`, `npm run lint`, `npm run build` and `npm run test:network`.

### Requirement 13: Dependencia del QR

**User Story:** Como mantenedor del despliegue, quiero que la dependencia del QR sea pequeña y esté en el lockfile, para que `npm ci` en el Dockerfile siga funcionando.

#### Acceptance Criteria

1. THE Cloud Royale SHALL add at most one new runtime dependency, used to draw the Código QR.
2. THE Cloud Royale SHALL declare a dependency compatible with React 19.
3. THE Cloud Royale SHALL update `package-lock.json` so that `npm ci` succeeds with the new dependency.
4. THE Cloud Royale SHALL display the Código QR without network access after the page has loaded.

### Requirement 14: Verificación con celulares reales

**User Story:** Como organizador de la feria, quiero comprobar el flujo completo con celulares reales, para saber que funciona antes del evento.

#### Acceptance Criteria

1. WHEN two phones on the same network scan the Código QR of a sala created on the laptop and each one enters its name and presses «Entrar», THE Cloud Royale SHALL show the three players in the list of the Sala de espera.
2. WHEN the three players press «Estoy listo» and the Anfitrión presses «INICIAR BATTLE ROYALE», THE Cloud Royale SHALL start the match with the three players.
