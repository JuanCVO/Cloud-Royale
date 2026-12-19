# Design Document

## Overview

La función añade tres piezas al cliente web y no toca el servidor:

1. Un módulo de funciones puras, `src/net/roomLink.ts`, que crea el enlace de sala, lee y limpia el parámetro `sala` y detecta direcciones locales.
2. Un panel de la sala de espera, `src/components/RoomShare.tsx`, que dibuja el QR, copia el enlace y avisa cuando el origen es `localhost`.
3. Un modo «invitación» en el diálogo «Unirse a una sala» de `TitleScreen`, con el código ya puesto y el campo de nombre dentro del diálogo.

### Decisiones clave

| Decisión | Elección | Motivo |
| --- | --- | --- |
| Dibujo del QR | `qrcode.react` 4.2.0, componente `QRCodeSVG` | Ver la sección «Dependencia». |
| Dónde viven las funciones puras | `src/net/roomLink.ts`, con pruebas en `src/net/roomLink.test.ts` | Es lógica de URL del cliente, no una regla de partida. El steering pide pruebas para la lógica pura. |
| Alfabeto del código | Se exporta `ROOM_CODE_ALPHABET` y `ROOM_CODE_LENGTH` desde `shared/rules.ts`, y `generateRoomCode()` los usa | Una sola fuente de verdad. El comportamiento de `generateRoomCode()` no cambia y el servidor no se modifica. |
| Nombre en el diálogo | El campo del diálogo edita el mismo estado `name` del menú | `act('join')` ya lee `name`, así que no se duplica el flujo de autenticación y unión. |
| Pantalla pequeña | Breakpoint `sm` de Tailwind (640 px) con clases CSS | Sin JavaScript para decidir qué se ve. Solo el cierre del diálogo al cambiar de tamaño usa `matchMedia`. |
| Copiar por HTTP | `navigator.clipboard` si existe y, si no, `document.execCommand('copy')` con un `textarea` temporal | `navigator.clipboard` solo existe en contextos seguros. Una página `http://192.168.x.x` no lo es. |
| Limpiar la URL | `history.replaceState` | No añade entradas al historial ni recarga. |

### Dependencia: `qrcode.react`

- Peer dependency `react` `^16.8 || ^17 || ^18 || ^19`, así que es compatible con React 19 ([package.json del repositorio](https://github.com/zpao/qrcode.react/blob/trunk/package.json)).
- Sin dependencias propias, `sideEffects: false` y salida ESM. Vite hace tree-shaking y solo entra el componente SVG.
- Genera SVG en el navegador. No hace peticiones de red.
- Licencia ISC, versión 4.2.0 mantenida en el repositorio `zpao/qrcode.react`.
- SVG escala sin pérdida, lo que ayuda a leerlo desde un metro.

Alternativas descartadas:

| Alternativa | Motivo |
| --- | --- |
| `qrcode` | Pensada para Node y canvas. Más grande y sin componente React. |
| `react-qr-code` | Cumple, pero usa una base de código de QR más antigua y expone menos opciones de margen. |
| `uqr` | Muy pequeña, pero habría que escribir y probar el dibujo SVG a mano. |

Se instala con `npm install qrcode.react@^4.2.0` para actualizar `package.json` y `package-lock.json`, porque el Dockerfile usa `npm ci`. El repositorio también tiene un `bun.lock`. El Dockerfile no lo usa y no se actualiza en esta función.

Al instalar hay que confirmar que `marginSize` existe en 4.2.0 y que `size` incluye el margen. Si no fuera así, se ajusta el tamaño en la tarea correspondiente.

## Architecture

```mermaid
flowchart LR
  subgraph Anfitrión
    L[LobbyScreen] --> S[RoomShare]
    S --> Q[QRCodeSVG]
    S --> C[copyText]
    S --> RL[roomLink.ts]
  end
  subgraph Invitado
    U[URL ?sala=CODIGO] --> T[TitleScreen]
    T --> RL
    T --> A[act join]
  end
  A --> SC[socketClient: authenticateGuest + emitJoinRoom]
  SC --> SV[(Servidor: room:join)]
```

Flujo del invitado:

```mermaid
sequenceDiagram
  participant P as Celular
  participant T as TitleScreen
  participant R as roomLink
  participant N as socketClient
  participant S as Servidor
  P->>T: Abre /?sala=abc234
  T->>R: parseRoomParam(search)
  R-->>T: valid ABC234
  T-->>P: Diálogo con código y nombre vacío
  P->>T: Escribe nombre y pulsa Entrar
  T->>N: authenticateGuest(nombre) y emitJoinRoom(ABC234)
  N->>S: room:join
  alt ok
    S-->>T: ok
    T->>R: removeRoomParam(href)
    T-->>P: Sala de espera
  else error
    S-->>T: mensaje del servidor
    T-->>P: Mensaje y botón Jugar en línea
  end
```

## Components and Interfaces

### `shared/rules.ts` (cambio mínimo)

```ts
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
// generateRoomCode() usa estas constantes. Misma salida y mismo comportamiento.
```

### `src/net/roomLink.ts` (funciones puras, sin DOM)

```ts
export type RoomParam =
  | { kind: 'absent' }
  | { kind: 'invalid' }
  | { kind: 'valid'; code: string }; // code en mayúsculas

export function isValidRoomCode(value: string): boolean;          // seis caracteres del alfabeto, sin distinguir mayúsculas
export function buildRoomLink(origin: string, code: string): string; // `${origin}/?sala=${CODE}`; origin sin barra final
export function parseRoomParam(search: string): RoomParam;         // absent si no existe la clave; invalid si está vacío o no es válido
export function removeRoomParam(href: string): string;             // devuelve ruta + consulta + fragmento sin `sala`
export function isLocalHost(hostname: string): boolean;            // 'localhost' o '127.0.0.1'
export function shouldOfferInvite(search: string): RoomParam;      // igual que parseRoomParam, pero absent si autostart=1
```

Reglas:

- `parseRoomParam` usa `URLSearchParams`, toma el primer valor de `sala` y no recorta espacios.
- `removeRoomParam` usa `URL` con una base ficticia, borra solo `sala` y devuelve `pathname + search + hash`. `URLSearchParams` vuelve a serializar los otros parámetros. Conservan clave, valor y orden. Pueden cambiar de codificación equivalente (por ejemplo `%20` por `+`).
- `shouldOfferInvite` aplica la precedencia de `autostart=1` (requisito 11.3). Con `autostart=1` devuelve `absent` y no toca la URL.
- `isLocalHost` compara el nombre exacto. `localhost.example.com` no cuenta.

### `src/net/copyText.ts` (navegador)

```ts
export async function copyText(text: string): Promise<boolean>;
// 1. navigator.clipboard?.writeText si existe; si lanza, sigue al paso 2.
// 2. textarea fuera de pantalla + select() + document.execCommand('copy').
// Devuelve true si algún método tuvo éxito; nunca lanza.
```

### `src/components/RoomShare.tsx`

Props: `{ roomCode: string; status: 'waiting' | ... }`. Se coloca en `LobbyScreen` encima del selector de traje, en la columna derecha.

- `sm` o más: tarjeta con fondo blanco y 272 px de lado alrededor del QR (`QRCodeSVG`, `level="M"`, `marginSize={4}`, `bgColor="#FFFFFF"`, `fgColor="#000000"`), el código en texto y el botón «Copiar enlace».
- Menos de `sm`: la tarjeta muestra solo los botones «Mostrar QR» y «Copiar enlace». «Mostrar QR» abre un diálogo con el QR (mismo componente `QRCodeSVG`) y un botón «Cerrar». Un `matchMedia('(min-width: 640px)')` cierra el diálogo al agrandar la ventana.
- Solo se pinta mientras `status === 'waiting'`.
- Estado de copia: `idle | copied | failed`. En `copied` muestra «Enlace copiado». En `failed` muestra «No se pudo copiar. Copia el enlace a mano.» y un `<input readOnly>` con el enlace, que se selecciona al aparecer.
- Si `isLocalHost(window.location.hostname)`, muestra sobre el QR el aviso: «Este QR no funciona en otros equipos porque el juego está abierto en localhost. Abre el juego con la IP de la red, por ejemplo http://192.168.1.20:3000.» El QR y el enlace se siguen mostrando.
- El botón «Copiar» antiguo de la cabecera de `LobbyScreen` se elimina. El código de seis caracteres sigue en la cabecera.

El QR usa colores fijos, así que no depende del tema. El contenedor blanco da el margen libre aunque el fondo de la tarjeta sea oscuro.

### `src/components/TitleScreen.tsx` (modo invitación)

Estado nuevo:

```ts
const invite = useState(() => shouldOfferInvite(window.location.search))[0]; // lectura inicial, sin efectos secundarios
const [fromLink, setFromLink] = useState(invite.kind === 'valid');
```

Inicialización:

- Si `invite.kind === 'valid'`: `modal = 'join'`, `code = invite.code`, `name = ''`.
- Si `invite.kind === 'invalid'`: `error = 'El enlace de la sala no es válido.'` y el menú normal. Un `useEffect` de montaje llama a `replaceUrl(removeRoomParam(...))`.
- Si `absent`: sin cambios.

Diálogo de unión:

- Con `fromLink`, el diálogo añade el campo `Tu nombre` (`aria-label`, `maxLength=18`, `autoFocus`), el texto «Escribe tu nombre para entrar a la sala {código}.» y deshabilita «Entrar» hasta tener al menos dos caracteres tras recortar. El campo del código mantiene `autoFocus` solo fuera de este modo.
- El campo edita `name`. `act('join')` no cambia: autentica con ese nombre y llama a `emitJoinRoom`.
- Si el servidor responde con error (`error` no vacío tras `act('join')`), el diálogo conserva nombre y código, muestra `error` y un botón «Jugar en línea». Ese botón llama a `close()` y luego `act('online')`.
- Cuando `act('join')` termina con `reply.ok` y `fromLink` es verdadero, se limpia la URL y se pone `fromLink` en falso.
- `close()` se usa también para la tecla Escape, que hoy llama a `setModal(null)` directamente. Con `fromLink`, `close()` limpia la URL, pone `fromLink` en falso y, si `name` está vacío, restaura un nombre por defecto `Nova####`.
- El botón «Unirse con código» del menú no cambia: `fromLink` es falso y el diálogo se comporta como hoy.

`replaceUrl(url)` llama a `history.replaceState(history.state, '', url)`.

### `src/App.tsx`

Sin cambios. El efecto de `autostart` sigue igual. `shouldOfferInvite` ya evita mostrar el diálogo cuando `autostart=1`.

### Textos de interfaz (español)

«Mostrar QR», «Copiar enlace», «Enlace copiado», «No se pudo copiar. Copia el enlace a mano.», «Tu nombre», «Entrar», «Entrando…», «Jugar en línea», «El enlace de la sala no es válido.», y el aviso de `localhost` descrito arriba.

## Data Models

No hay datos persistentes ni cambios de esquema.

| Dato | Forma | Origen |
| --- | --- | --- |
| `RoomParam` | `absent`, `invalid` o `valid` con `code` | `parseRoomParam` |
| Enlace de sala | `string` `http(s)://host[:puerto]/?sala=ABC234` | `buildRoomLink` |
| Estado de copia | `'idle' \| 'copied' \| 'failed'` | `RoomShare` |

El ejemplo `http://192.168.1.20:3000/?sala=ABC234` tiene 41 caracteres. A nivel de corrección `M` cabe en una versión 3 (29 módulos). Con el margen de 4 módulos son 37 módulos, que a 272 px dan unos 7 px por módulo.

## Error Handling

| Situación | Respuesta |
| --- | --- |
| `sala` presente y no válido (vacío, longitud distinta, `0`, `1`, `I`, `O`, otros símbolos) | Menú normal, aviso «El enlace de la sala no es válido.» y limpieza de la URL |
| Sala inexistente, llena o ya empezada | Mensaje de `joinRoom()` en el diálogo, nombre y código conservados, botón «Jugar en línea» |
| Servidor sin respuesta | Mensaje que ya produce `roomRequest` o `act`, «Entrar» habilitado |
| `navigator.clipboard` no disponible | Se usa `execCommand('copy')` |
| Ningún método de copia funciona | Mensaje de fallo y campo con el enlace seleccionado |
| `localhost` o `127.0.0.1` | Aviso permanente junto al QR |
| `autostart=1` y `sala` a la vez | Gana `autostart`. No se muestra el diálogo y `sala` no se toca |

## Testing Strategy

La lógica pura se prueba con `node:test` ejecutado por `tsx --test`. El comportamiento de interfaz y de red se comprueba a mano porque el proyecto no tiene entorno de pruebas de componentes y esta función no lo añade.

| Qué | Cómo | Requisitos |
| --- | --- | --- |
| `buildRoomLink`, `parseRoomParam`, `removeRoomParam`, `isLocalHost`, `shouldOfferInvite` | `src/net/roomLink.test.ts` con ejemplos y propiedades | 1.3, 5.1, 5.3, 6.4, 8.1 a 8.4, 10.3, 11.3, 12.1 a 12.5 |
| `generateRoomCode()` produce siempre códigos que pasan `isValidRoomCode` | Misma suite, 200 repeticiones | 12.2 |
| Archivo de pruebas en el script `test` | Revisar `package.json` | 12.6 |
| `npm test`, `npm run lint`, `npm run build`, `npm run test:network` | Ejecutar tras cada tarea | 12.7, 11.5 |
| `npm ci` con la nueva dependencia | Ejecutar en limpio | 13.1 a 13.3 |
| QR sin red | Cargar el juego, cortar la red y abrir una sala. Buscar URL externas en `dist/` | 1.4, 13.4 |
| Colores, margen, tamaño y botón «Mostrar QR» | Revisión visual en portátil y en ventana de menos de 640 px | 2.1 a 2.4, 3.1 a 3.4 |
| Copia por HTTP desde una IP | Abrir `http://<IP>:3000` en otro equipo y pulsar «Copiar enlace»; repetir bloqueando el copiado para ver el campo seleccionado | 4.1 a 4.5 |
| Diálogo, nombre, errores y URL | Abrir enlaces válidos, en minúsculas, inválidos, con sala llena y con sala empezada; recargar tras entrar | 6.x a 10.x |
| `autostart=1` y menú «Unirse con código» sin cambios | Regresión manual | 11.3, 11.4 |
| Dos celulares y la partida | Escenario de la feria | 14.1, 14.2 |

Pruebas basadas en propiedades: el proyecto no incluye una librería de propiedades y la regla es añadir una sola dependencia. Las propiedades se escriben como bucles de al menos 100 iteraciones con un generador pseudoaleatorio con semilla (por ejemplo `mulberry32`) dentro del archivo de pruebas. Cada una lleva un comentario `Feature: entrar-con-qr, Property N`. Si una prueba falla, imprime la semilla y la entrada.

## Correctness Properties

*Una propiedad es una característica que debe cumplirse en todas las ejecuciones válidas del sistema. Es una afirmación formal de lo que el sistema debe hacer.*

### Property 1: Ida y vuelta del enlace

*For any* origen `http(s)` y *for any* Código válido escrito en cualquier combinación de mayúsculas y minúsculas, `buildRoomLink(origen, código)` debe ser igual al origen más `/?sala=` más el código en mayúsculas, y `parseRoomParam` aplicado a la consulta de ese enlace debe devolver `valid` con el código en mayúsculas.

**Validates: Requirements 1.3, 6.2**

### Property 2: El código no distingue mayúsculas

*For any* Código válido, `parseRoomParam('?sala=' + minúsculas)` debe ser igual a `parseRoomParam('?sala=' + mayúsculas)`.

**Validates: Requirements 6.4**

### Property 3: Todo código no válido se clasifica como inválido

*For any* cadena que no sea un Código válido (longitud distinta de seis, caracteres fuera del alfabeto como `0`, `1`, `I` y `O`, espacios o símbolos, o cadena vacía), `parseRoomParam('?sala=' + cadena)` debe devolver `invalid`, y `shouldOfferInvite` también.

**Validates: Requirements 8.1, 8.2, 8.4**

### Property 4: Sin parámetro, ausente

*For any* consulta que no contenga la clave `sala`, con cualquier conjunto de otros parámetros, `parseRoomParam` debe devolver `absent`.

**Validates: Requirements 8.3**

### Property 5: Quitar `sala` conserva todo lo demás

*For any* URL con ruta, parámetros arbitrarios distintos de `sala`, un valor de `sala` y un fragmento opcional, `removeRoomParam` debe devolver una URL sin la clave `sala`, con los mismos otros parámetros (clave, valor y orden), la misma ruta y el mismo fragmento. Aplicarlo dos veces debe dar el mismo resultado que aplicarlo una vez.

**Validates: Requirements 10.3**

### Property 6: `isLocalHost` acepta solo dos nombres

*For any* nombre de host, `isLocalHost` debe devolver verdadero si y solo si es `localhost` o `127.0.0.1`.

**Validates: Requirements 5.1, 5.3**

### Property 7: `autostart=1` anula la invitación

*For any* consulta que contenga `autostart=1`, con o sin `sala` y con cualquier valor de `sala`, `shouldOfferInvite` debe devolver `absent`.

**Validates: Requirements 11.3**

### Property 8: Los códigos generados son válidos

*For any* código producido por `generateRoomCode()`, `isValidRoomCode` debe devolver verdadero.

**Validates: Requirements 12.2**
