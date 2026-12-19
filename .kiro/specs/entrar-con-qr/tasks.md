# Implementation Plan: Entrar con QR

## Overview

El plan sigue el orden de dependencia del diseño. Primero se comparte el alfabeto del código de sala, luego se crean las funciones puras de `roomLink` con sus pruebas, después se instala la dependencia del QR, y por último se construyen los componentes de interfaz (`RoomShare` y `TitleScreen`). Las tareas no tocan nada dentro de `server/`.

Las pruebas de `roomLink` y los pasos de verificación no llevan `*` porque el usuario los exige. Tras cada tarea de código se ejecutan `npm test` y `npm run lint`. `npm run build` y `npm run test:network` se ejecutan tras instalar la dependencia (tarea 4) y en el checkpoint final (tarea 8).

## Tasks

- [x] 1. Compartir el alfabeto del código de sala en `shared/rules.ts`
  - [x] 1.1 Exportar `ROOM_CODE_ALPHABET` y `ROOM_CODE_LENGTH` y usarlas en `generateRoomCode()`
    - Añadir `export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'` y `export const ROOM_CODE_LENGTH = 6` en `shared/rules.ts`
    - Hacer que `generateRoomCode()` use ambas constantes sin cambiar su salida ni su comportamiento
    - No modificar ningún archivo de `server/`
    - _Requirements: 12.2, 11.5_
  - [x] 1.2 Ejecutar `npm test` y `npm run lint`
    - Confirmar que ambos comandos terminan sin errores
    - _Requirements: 12.7_

- [x] 2. Crear las funciones puras en `src/net/roomLink.ts`
  - [x] 2.1 Implementar `roomLink.ts`
    - Definir el tipo `RoomParam` (`absent`, `invalid`, `valid` con `code` en mayúsculas)
    - Implementar `isValidRoomCode`, `buildRoomLink`, `parseRoomParam`, `removeRoomParam`, `isLocalHost` y `shouldOfferInvite` según el diseño
    - Importar `ROOM_CODE_ALPHABET` y `ROOM_CODE_LENGTH` desde `shared/rules.ts`
    - `parseRoomParam` toma el primer valor de `sala` con `URLSearchParams` y no recorta espacios
    - `removeRoomParam` borra solo `sala` y devuelve ruta, consulta y fragmento
    - `shouldOfferInvite` devuelve `absent` cuando la consulta contiene `autostart=1`
    - _Requirements: 1.3, 6.4, 8.1, 8.2, 8.3, 8.4, 10.3, 11.3, 12.1, 12.2, 12.3, 12.4, 5.1, 5.3_
  - [x] 2.2 Ejecutar `npm test` y `npm run lint`
    - Confirmar que ambos comandos terminan sin errores
    - _Requirements: 12.7_

- [x] 3. Escribir las pruebas de `roomLink` en `src/net/roomLink.test.ts`
  - [x] 3.1 Escribir las pruebas con ejemplos
    - Usar `node:test` y `node:assert`
    - Cubrir un código en minúsculas, un código inválido (longitud incorrecta y caracteres `0`, `1`, `I`, `O`), un parámetro ausente, un parámetro vacío, otros parámetros presentes junto a `sala`, y la detección de `localhost`, `127.0.0.1` y `localhost.example.com`
    - Cubrir `autostart=1` con y sin `sala`
    - _Requirements: 12.5, 6.4, 8.1, 8.2, 8.3, 5.1, 5.3, 11.3_
  - [x] 3.2 Escribir las propiedades 1 a 4 como bucles con semilla
    - Añadir un generador pseudoaleatorio con semilla (por ejemplo `mulberry32`) dentro del archivo, sin librería nueva
    - Cada propiedad itera al menos 100 veces e imprime la semilla y la entrada si falla
    - Cada una lleva un comentario `Feature: entrar-con-qr, Property N` y la marca `**Validates: Requirements ...**`
    - **Property 1: Ida y vuelta del enlace**
    - **Validates: Requirements 1.3, 6.2**
    - **Property 2: El código no distingue mayúsculas**
    - **Validates: Requirements 6.4**
    - **Property 3: Todo código no válido se clasifica como inválido**
    - **Validates: Requirements 8.1, 8.2, 8.4**
    - **Property 4: Sin parámetro, ausente**
    - **Validates: Requirements 8.3**
    - _Requirements: 12.5, 1.3, 6.2, 6.4, 8.1, 8.2, 8.3, 8.4_
  - [x] 3.3 Escribir las propiedades 5 a 8 como bucles con semilla
    - Mismas reglas que en 3.2: al menos 100 iteraciones, semilla impresa al fallar, comentario `Feature: entrar-con-qr, Property N` y marca `**Validates: Requirements ...**`
    - La propiedad 8 usa `generateRoomCode()` con al menos 200 repeticiones
    - **Property 5: Quitar `sala` conserva todo lo demás**
    - **Validates: Requirements 10.3**
    - **Property 6: `isLocalHost` acepta solo dos nombres**
    - **Validates: Requirements 5.1, 5.3**
    - **Property 7: `autostart=1` anula la invitación**
    - **Validates: Requirements 11.3**
    - **Property 8: Los códigos generados son válidos**
    - **Validates: Requirements 12.2**
    - _Requirements: 12.5, 10.3, 5.1, 5.3, 11.3, 12.2_
  - [x] 3.4 Añadir `src/net/roomLink.test.ts` al script `test` de `package.json`
    - Conservar los archivos de prueba que ya aparecen en el script
    - _Requirements: 12.6_
  - [x] 3.5 Ejecutar `npm test` y `npm run lint`
    - Confirmar que las pruebas nuevas se ejecutan y pasan, y que lint no da errores
    - _Requirements: 12.5, 12.6, 12.7_

- [x] 4. Instalar la dependencia del QR
  - Nota previa: el terminal debe estar operativo antes de empezar esta tarea (el SSH pedía contraseña). Sin terminal no se puede instalar la dependencia ni actualizar `package-lock.json`.
  - [x] 4.1 Ejecutar `npm install qrcode.react@^4.2.0`
    - Confirmar que `package.json` y `package-lock.json` se actualizan y que es la única dependencia de ejecución nueva
    - _Requirements: 13.1, 13.2, 13.3_
  - [x] 4.2 Confirmar `marginSize` y el tamaño total
    - Revisar los tipos de `qrcode.react` 4.2.0 en `node_modules` y comprobar que existe la prop `marginSize`
    - Comprobar que `size` incluye el margen; si no fuera así, anotar el ajuste de tamaño que se aplicará en la tarea 6.1
    - _Requirements: 2.2, 2.3_
  - [x] 4.3 Comprobar `npm ci`
    - Ejecutar `npm ci` en limpio y confirmar que termina sin errores
    - _Requirements: 13.3_
  - [x] 4.4 Ejecutar `npm test`, `npm run lint`, `npm run build` y `npm run test:network`
    - Confirmar que los cuatro comandos terminan sin errores tras instalar la dependencia
    - _Requirements: 12.7, 13.1_

- [x] 5. Crear `src/net/copyText.ts`
  - [x] 5.1 Implementar `copyText(text): Promise<boolean>`
    - Usar `navigator.clipboard.writeText` si existe y, si falta o lanza un error, usar un `textarea` fuera de pantalla con `select()` y `document.execCommand('copy')`
    - Devolver `true` si algún método funciona y `false` en caso contrario; la función nunca lanza
    - Eliminar el `textarea` temporal en todos los casos
    - _Requirements: 4.2, 4.3, 4.4, 4.5_
  - [x] 5.2 Ejecutar `npm test` y `npm run lint`
    - Confirmar que ambos comandos terminan sin errores
    - _Requirements: 12.7_

- [x] 6. Crear `RoomShare` e integrarlo en la sala de espera
  - [x] 6.1 Crear `src/components/RoomShare.tsx`
    - Dibujar el QR con `QRCodeSVG` (`level="M"`, `marginSize={4}`, `bgColor="#FFFFFF"`, `fgColor="#000000"`) a 272 px de lado, con el código de sala en texto, dentro de un contenedor blanco que no depende del tema
    - Pintar el componente solo mientras `status === 'waiting'`
    - En `sm` o más mostrar el QR y «Copiar enlace»; en pantalla pequeña mostrar «Mostrar QR» y «Copiar enlace», con un diálogo que contiene el QR y un botón «Cerrar»
    - Cerrar el diálogo cuando `matchMedia('(min-width: 640px)')` pasa a verdadero
    - Estado de copia `idle | copied | failed` con los textos «Enlace copiado» y «No se pudo copiar. Copia el enlace a mano.»; en `failed` mostrar un `<input readOnly>` con el enlace seleccionado
    - Mostrar el aviso de `localhost` cuando `isLocalHost(window.location.hostname)` es verdadero, sin ocultar el QR ni el enlace
    - Construir el enlace con `buildRoomLink(window.location.origin, roomCode)`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 3.4, 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 5.4, 13.4_
  - [x] 6.2 Integrar `RoomShare` en `src/components/LobbyScreen.tsx`
    - Colocar `RoomShare` encima del selector de traje, en la columna derecha
    - Quitar el botón «Copiar» antiguo de la cabecera y conservar el código de seis caracteres
    - _Requirements: 1.1, 1.2, 3.3, 4.1_
  - [x] 6.3 Ejecutar `npm test` y `npm run lint`
    - Confirmar que ambos comandos terminan sin errores
    - _Requirements: 12.7_

- [x] 7. Añadir el modo invitación a `src/components/TitleScreen.tsx`
  - [x] 7.1 Estado de invitación y aviso de enlace inválido
    - Leer `shouldOfferInvite(window.location.search)` una sola vez al iniciar
    - Con `valid`: abrir el diálogo de unión con el código en mayúsculas y el nombre vacío, sin unirse a la sala
    - Con `invalid`: mostrar el menú normal con el aviso «El enlace de la sala no es válido.» y limpiar la URL al montar con `history.replaceState(history.state, '', removeRoomParam(...))`
    - Con `absent`: sin cambios
    - _Requirements: 6.1, 6.2, 6.4, 6.5, 8.1, 8.2, 8.3, 8.4, 10.5, 11.3_
  - [x] 7.2 Campo de nombre y botón «Entrar»
    - Añadir en el diálogo, cuando viene de un enlace, el campo «Tu nombre» (`maxLength` 18, `autoFocus`) que edita el mismo estado `name`, y el texto «Escribe tu nombre para entrar a la sala {código}.»
    - Deshabilitar «Entrar» hasta tener al menos dos caracteres tras recortar espacios
    - Mostrar «Entrando…» y deshabilitar «Entrar» mientras la petición está en curso
    - Mantener `act('join')` sin cambios, de modo que use `authenticateGuest` y `emitJoinRoom`
    - Mantener el comportamiento actual del botón «Unirse con código» del menú
    - _Requirements: 6.3, 7.1, 7.2, 7.3, 7.4, 7.5, 11.1, 11.2, 11.4_
  - [x] 7.3 Errores del servidor y botón «Jugar en línea»
    - Mostrar el mensaje del servidor dentro del diálogo y conservar el nombre y el código
    - Mostrar el botón «Jugar en línea», que cierra el diálogo y luego llama a `act('online')`
    - Si el servidor no responde, mostrar el error que ya produce el código existente y mantener «Entrar» habilitado
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_
  - [x] 7.4 Cierre, tecla Escape y limpieza de la URL
    - Cuando `act('join')` termina con `reply.ok` y el diálogo viene de un enlace, limpiar la URL con `history.replaceState` y poner `fromLink` en falso
    - Hacer que `close()` y la tecla Escape limpien la URL, pongan `fromLink` en falso y, si `name` está vacío, restauren un nombre por defecto `Nova####`
    - Conservar los demás parámetros, la ruta y el fragmento, sin añadir entradas al historial ni recargar
    - _Requirements: 10.1, 10.2, 10.3, 10.4_
  - [x] 7.5 Ejecutar `npm test` y `npm run lint`
    - Confirmar que ambos comandos terminan sin errores
    - _Requirements: 12.7_

- [x] 8. Checkpoint final
  - Ejecutar `npm test`, `npm run lint`, `npm run build` y `npm run test:network`, y confirmar que los cuatro terminan sin errores
  - Revisar con `git status` y `git diff --stat` que no cambió ningún archivo de `server/`
  - Comprobar el QR sin red: cargar el juego, cortar la red, abrir una sala y ver el QR; buscar URL externas del QR en `dist/`
  - Asegurarse de que todas las pruebas pasan y preguntar al usuario si surgen dudas
  - _Requirements: 1.4, 11.5, 12.7, 13.3, 13.4_

- [ ] 9. Verificación manual con celulares reales y regresión
  - [~] 9.1 Probar con dos celulares en la misma red
    - Abrir el juego en el portátil con la IP de la red, crear una sala y escanear el QR con dos celulares
    - Escribir un nombre en cada celular, pulsar «Entrar» y confirmar que los tres jugadores aparecen en la sala de espera
    - Pulsar «Estoy listo» en los tres equipos y «INICIAR BATTLE ROYALE» en el portátil, y confirmar que la partida empieza con los tres jugadores
    - _Requirements: 14.1, 14.2, 11.1_
  - [~] 9.2 Regresión manual de `?autostart=1` y de «Unirse con código»
    - Abrir `/?autostart=1` y `/?autostart=1&sala=ABC234` y confirmar que empieza el entrenamiento como antes y sin diálogo
    - Abrir el menú y pulsar «Unirse con código» y confirmar que el diálogo se comporta como antes
    - _Requirements: 11.3, 11.4_

## Notes

- Ninguna tarea lleva `*`: las pruebas de `roomLink` y los pasos de verificación son obligatorios.
- Cada tarea cita criterios de `requirements.md` para mantener la trazabilidad.
- Las propiedades 1 a 8 se escriben como bucles con semilla en `src/net/roomLink.test.ts`, sin librería nueva.
- No se modifica ningún archivo de `server/`.
- Este flujo solo crea el plan. Para ejecutar una tarea, abre `tasks.md` y pulsa «Start task».

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2.1"] },
    { "id": 3, "tasks": ["2.2"] },
    { "id": 4, "tasks": ["3.1"] },
    { "id": 5, "tasks": ["3.2"] },
    { "id": 6, "tasks": ["3.3"] },
    { "id": 7, "tasks": ["3.4"] },
    { "id": 8, "tasks": ["3.5"] },
    { "id": 9, "tasks": ["4.1"] },
    { "id": 10, "tasks": ["4.2"] },
    { "id": 11, "tasks": ["4.3"] },
    { "id": 12, "tasks": ["4.4"] },
    { "id": 13, "tasks": ["5.1"] },
    { "id": 14, "tasks": ["5.2"] },
    { "id": 15, "tasks": ["6.1"] },
    { "id": 16, "tasks": ["6.2"] },
    { "id": 17, "tasks": ["6.3"] },
    { "id": 18, "tasks": ["7.1"] },
    { "id": 19, "tasks": ["7.2"] },
    { "id": 20, "tasks": ["7.3"] },
    { "id": 21, "tasks": ["7.4"] },
    { "id": 22, "tasks": ["7.5"] },
    { "id": 23, "tasks": ["8"] },
    { "id": 24, "tasks": ["9.1"] },
    { "id": 25, "tasks": ["9.2"] }
  ]
}
```
