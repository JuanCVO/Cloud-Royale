import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '../../shared/rules';

export type RoomParam =
  | { kind: 'absent' }
  | { kind: 'invalid' }
  | { kind: 'valid'; code: string }; // code en mayúsculas

const ROOM_PARAM = 'sala';
const DUMMY_BASE = 'http://roomlink.invalid';

/** Seis caracteres ASCII del alfabeto de códigos de sala, sin distinguir mayúsculas. */
export function isValidRoomCode(value: string): boolean {
  if (value.length !== ROOM_CODE_LENGTH) return false;
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    // Solo ASCII: evita que toUpperCase() convierta letras como «ſ» en «S».
    if (c.charCodeAt(0) > 0x7f) return false;
    if (!ROOM_CODE_ALPHABET.includes(c.toUpperCase())) return false;
  }
  return true;
}

/** `${origin}/?sala=${CODE}`. El origen se usa sin barra final. */
export function buildRoomLink(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, '')}/?${ROOM_PARAM}=${encodeURIComponent(code.toUpperCase())}`;
}

/** absent si no existe la clave; invalid si está vacío o no es un código válido. */
export function parseRoomParam(search: string): RoomParam {
  const params = new URLSearchParams(search);
  if (!params.has(ROOM_PARAM)) return { kind: 'absent' };
  const value = params.get(ROOM_PARAM) ?? '';
  if (!isValidRoomCode(value)) return { kind: 'invalid' };
  return { kind: 'valid', code: value.toUpperCase() };
}

/** Borra solo `sala` y devuelve ruta + consulta + fragmento. */
export function removeRoomParam(href: string): string {
  const url = new URL(href, DUMMY_BASE);
  url.searchParams.delete(ROOM_PARAM);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function isLocalHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1';
}

/** Igual que parseRoomParam, pero con `autostart=1` devuelve absent. */
export function shouldOfferInvite(search: string): RoomParam {
  if (new URLSearchParams(search).getAll('autostart').includes('1')) {
    return { kind: 'absent' };
  }
  return parseRoomParam(search);
}
