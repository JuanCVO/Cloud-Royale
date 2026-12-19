import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildRoomLink,
  isLocalHost,
  isValidRoomCode,
  parseRoomParam,
  removeRoomParam,
  shouldOfferInvite,
} from './roomLink';
import { generateRoomCode } from '../../shared/rules';

describe('roomLink: ejemplos', () => {
  it('acepta un código en minúsculas y lo devuelve en mayúsculas', () => {
    assert.deepEqual(parseRoomParam('?sala=abc234'), { kind: 'valid', code: 'ABC234' });
    assert.ok(isValidRoomCode('abc234'));
    assert.equal(buildRoomLink('http://192.168.1.20:3000', 'abc234'), 'http://192.168.1.20:3000/?sala=ABC234');
  });

  it('marca como inválido un código de longitud incorrecta', () => {
    assert.deepEqual(parseRoomParam('?sala=ABC23'), { kind: 'invalid' });
    assert.deepEqual(parseRoomParam('?sala=ABC2345'), { kind: 'invalid' });
  });

  it('marca como inválido un código con los caracteres 0, 1, I u O', () => {
    for (const bad of ['ABC230', 'ABC231', 'ABC23I', 'ABC23O', 'abc23i']) {
      assert.deepEqual(parseRoomParam(`?sala=${bad}`), { kind: 'invalid' }, bad);
    }
  });

  it('devuelve absent cuando falta el parámetro', () => {
    assert.deepEqual(parseRoomParam(''), { kind: 'absent' });
    assert.deepEqual(parseRoomParam('?otro=1'), { kind: 'absent' });
  });

  it('marca como inválido un parámetro vacío', () => {
    assert.deepEqual(parseRoomParam('?sala='), { kind: 'invalid' });
    assert.deepEqual(parseRoomParam('?sala'), { kind: 'invalid' });
  });

  it('lee sala junto a otros parámetros y los conserva al quitarla', () => {
    assert.deepEqual(parseRoomParam('?a=1&sala=ABC234&b=2'), { kind: 'valid', code: 'ABC234' });
    assert.equal(removeRoomParam('/juego?a=1&sala=ABC234&b=2#x'), '/juego?a=1&b=2#x');
    assert.equal(removeRoomParam('/?sala=ABC234'), '/');
  });

  it('detecta localhost y 127.0.0.1 pero no localhost.example.com', () => {
    assert.equal(isLocalHost('localhost'), true);
    assert.equal(isLocalHost('127.0.0.1'), true);
    assert.equal(isLocalHost('localhost.example.com'), false);
    assert.equal(isLocalHost('192.168.1.20'), false);
  });

  it('autostart=1 anula la invitación, con y sin sala', () => {
    assert.deepEqual(shouldOfferInvite('?autostart=1'), { kind: 'absent' });
    assert.deepEqual(shouldOfferInvite('?autostart=1&sala=ABC234'), { kind: 'absent' });
    assert.deepEqual(shouldOfferInvite('?autostart=1&sala=xx'), { kind: 'absent' });
    assert.deepEqual(shouldOfferInvite('?sala=ABC234'), { kind: 'valid', code: 'ABC234' });
    assert.deepEqual(shouldOfferInvite('?autostart=0&sala=ABC234'), { kind: 'valid', code: 'ABC234' });
  });
});

// ---------------------------------------------------------------------------
// Propiedades con generador pseudoaleatorio con semilla (sin librerías).
// Los ayudantes de esta sección los reutilizan también las propiedades 5 a 8.
// ---------------------------------------------------------------------------

const PROPERTY_ITERATIONS = 100;
const BASE_SEED = 0xc10d0a1e;

/** PRNG mulberry32: devuelve un generador de números en [0, 1). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;

const randInt = (rng: Rng, min: number, max: number): number => min + Math.floor(rng() * (max - min + 1));
const pick = <T>(rng: Rng, items: readonly T[] | string): T | string =>
  items[Math.floor(rng() * items.length)];
const randString = (rng: Rng, chars: string, length: number): string => {
  let out = '';
  for (let i = 0; i < length; i++) out += pick(rng, chars);
  return out;
};

// Alfabeto literal, independiente del código bajo prueba.
const VALID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const VALID_CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/i;

/** Código válido (6 caracteres del alfabeto) en mayúsculas. */
const genValidCode = (rng: Rng): string => randString(rng, VALID_CHARS, 6);

/** Mezcla mayúsculas y minúsculas al azar. */
const randomizeCase = (rng: Rng, s: string): string =>
  [...s].map((c) => (rng() < 0.5 ? c.toLowerCase() : c.toUpperCase())).join('');

const genOrigin = (rng: Rng): string => {
  const scheme = pick(rng, ['http', 'https']);
  const host = rng() < 0.5
    ? `${randInt(rng, 1, 255)}.${randInt(rng, 0, 255)}.${randInt(rng, 0, 255)}.${randInt(rng, 1, 254)}`
    : `${randString(rng, 'abcdefghijklmnopqrstuvwxyz', randInt(rng, 3, 10))}.example.com`;
  const port = rng() < 0.5 ? `:${randInt(rng, 1024, 65535)}` : '';
  return `${scheme}://${host}${port}`;
};

/** Cadena que no es un Código válido, con una categoría elegida al azar. */
const genInvalidCode = (rng: Rng): string => {
  const any = VALID_CHARS + 'abcdefghijklmnopqrstuvwxyz';
  switch (randInt(rng, 0, 5)) {
    case 0: // vacía
      return '';
    case 1: { // longitud distinta de seis
      let len = randInt(rng, 1, 12);
      if (len === 6) len = 7;
      return randString(rng, any, len);
    }
    case 2: { // seis caracteres con al menos uno de 0, 1, I, O (o minúsculas i, o)
      const chars = randString(rng, any, 6).split('');
      chars[randInt(rng, 0, 5)] = pick(rng, '01IOio') as string;
      return chars.join('');
    }
    case 3: { // seis caracteres con espacio o símbolo
      const chars = randString(rng, any, 6).split('');
      chars[randInt(rng, 0, 5)] = pick(rng, ' -_.!@#$%&*()[]{}/\\"\'<>?¡ñé') as string;
      return chars.join('');
    }
    case 4: // código válido con espacios alrededor (no se recorta)
      return `${pick(rng, [' ', '  ', '\t'])}${genValidCode(rng)}${pick(rng, ['', ' '])}`;
    default: { // cadena arbitraria de símbolos y letras
      return randString(rng, any + ' 01IO-_!', randInt(rng, 1, 10));
    }
  }
};

const KEY_POOL = ['autostart', 'mode', 'name', 'lang', 'debug', 'Sala', 'SALA', 'salas', 'sala2', 'xsala', 'room', 'a'];

/** Consulta con otros parámetros pero sin la clave exacta `sala`. */
const genQueryWithoutSala = (rng: Rng): string => {
  const count = randInt(rng, 0, 5);
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const key = pick(rng, KEY_POOL) as string;
    const value = randString(rng, 'abcXYZ019 -_.', randInt(rng, 0, 8));
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  }
  if (count === 0) return rng() < 0.5 ? '' : '?';
  return `?${parts.join('&')}`;
};

/**
 * Ejecuta `check` con una semilla distinta por iteración. Si falla, imprime
 * la semilla y la entrada y vuelve a lanzar el error.
 */
function runProperty<T>(
  name: string,
  generate: (rng: Rng) => T,
  check: (input: T) => void,
  iterations = PROPERTY_ITERATIONS,
): void {
  for (let i = 0; i < iterations; i++) {
    const seed = (BASE_SEED + i) >>> 0;
    const input = generate(mulberry32(seed));
    try {
      check(input);
    } catch (err) {
      console.error(`${name} falló. semilla=${seed} entrada=${JSON.stringify(input)}`);
      throw err;
    }
  }
}

describe('roomLink: propiedades', () => {
  // Feature: entrar-con-qr, Property 1: Ida y vuelta del enlace
  // **Validates: Requirements 1.3, 6.2**
  it('Property 1: ida y vuelta del enlace', () => {
    runProperty(
      'Property 1',
      (rng) => {
        const upper = genValidCode(rng);
        return { origin: genOrigin(rng), code: randomizeCase(rng, upper), upper };
      },
      ({ origin, code, upper }) => {
        const link = buildRoomLink(origin, code);
        assert.equal(link, `${origin}/?sala=${upper}`);
        const search = new URL(link).search;
        assert.deepEqual(parseRoomParam(search), { kind: 'valid', code: upper });
      },
    );
  });

  // Feature: entrar-con-qr, Property 2: El código no distingue mayúsculas
  // **Validates: Requirements 6.4**
  it('Property 2: el código no distingue mayúsculas', () => {
    runProperty('Property 2', genValidCode, (code) => {
      assert.deepEqual(
        parseRoomParam('?sala=' + code.toLowerCase()),
        parseRoomParam('?sala=' + code.toUpperCase()),
      );
    });
  });

  // Feature: entrar-con-qr, Property 3: Todo código no válido se clasifica como inválido
  // **Validates: Requirements 8.1, 8.2, 8.4**
  it('Property 3: todo código no válido se clasifica como inválido', () => {
    runProperty(
      'Property 3',
      (rng) => {
        let s = genInvalidCode(rng);
        // Garantía independiente de que la entrada no sea un código válido.
        while (VALID_CODE_RE.test(s)) s = genInvalidCode(rng);
        return s;
      },
      (s) => {
        const query = '?sala=' + encodeURIComponent(s);
        assert.deepEqual(parseRoomParam(query), { kind: 'invalid' });
        assert.deepEqual(shouldOfferInvite(query), { kind: 'invalid' });
      },
    );
  });

  // Feature: entrar-con-qr, Property 4: Sin parámetro, ausente
  // **Validates: Requirements 8.3**
  it('Property 4: sin parámetro sala, ausente', () => {
    runProperty('Property 4', genQueryWithoutSala, (query) => {
      assert.deepEqual(parseRoomParam(query), { kind: 'absent' });
    });
  });

  // Feature: entrar-con-qr, Property 5: Quitar `sala` conserva todo lo demás
  // **Validates: Requirements 10.3**
  it('Property 5: quitar sala conserva todo lo demás', () => {
    runProperty(
      'Property 5',
      (rng) => {
        const path = pick(rng, ['/', '/juego', '/a/b', '/sala/x']) as string;
        const others: [string, string][] = [];
        const count = randInt(rng, 0, 5);
        for (let i = 0; i < count; i++) {
          others.push([
            pick(rng, KEY_POOL) as string,
            randString(rng, 'abcXYZ019 -_.', randInt(rng, 0, 8)),
          ]);
        }
        const all = others.map(([k, v]) => [k, v] as [string, string]);
        const salaValue = rng() < 0.5 ? genValidCode(rng) : genInvalidCode(rng);
        all.splice(randInt(rng, 0, all.length), 0, ['sala', salaValue]);
        const query = `?${all.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&')}`;
        const hash = pick(rng, ['', '#x', '#seccion-2']) as string;
        return { path, others, href: `${path}${query}${hash}`, hash };
      },
      ({ path, others, href, hash }) => {
        const result = removeRoomParam(href);
        const parsed = new URL(result, 'http://roomlink.invalid');
        assert.equal(parsed.pathname, path);
        assert.equal(parsed.hash, hash);
        assert.equal(parsed.searchParams.has('sala'), false);
        assert.deepEqual([...parsed.searchParams.entries()], others);
        assert.equal(removeRoomParam(result), result);
      },
    );
  });

  // Feature: entrar-con-qr, Property 6: isLocalHost acepta solo dos nombres
  // **Validates: Requirements 5.1, 5.3**
  it('Property 6: isLocalHost acepta solo localhost y 127.0.0.1', () => {
    runProperty(
      'Property 6',
      (rng) => {
        switch (randInt(rng, 0, 4)) {
          case 0:
            return pick(rng, ['localhost', '127.0.0.1']) as string;
          case 1:
            return pick(rng, [
              'localhost.example.com', 'LOCALHOST', 'localhost.', ' localhost', '127.0.0.2',
              '127.0.0.1.', '0.0.0.0', '::1', '[::1]', 'mylocalhost', '',
            ]) as string;
          case 2:
            return genOrigin(rng).replace(/^https?:\/\//, '').replace(/:\d+$/, '');
          case 3:
            return `${randInt(rng, 0, 255)}.${randInt(rng, 0, 255)}.${randInt(rng, 0, 255)}.${randInt(rng, 0, 255)}`;
          default:
            return randString(rng, 'abcdefghijklmnopqrstuvwxyz0123456789.-:', randInt(rng, 0, 15));
        }
      },
      (host) => {
        assert.equal(isLocalHost(host), host === 'localhost' || host === '127.0.0.1');
      },
    );
  });

  // Feature: entrar-con-qr, Property 7: autostart=1 anula la invitación
  // **Validates: Requirements 11.3**
  it('Property 7: autostart=1 anula la invitación', () => {
    runProperty(
      'Property 7',
      (rng) => {
        const parts: string[] = [];
        const extra = randInt(rng, 0, 3);
        for (let i = 0; i < extra; i++) {
          const key = pick(rng, KEY_POOL.filter((k) => k !== 'autostart')) as string;
          parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(randString(rng, 'abc019 ', randInt(rng, 0, 5)))}`);
        }
        const salaKind = randInt(rng, 0, 3);
        if (salaKind === 1) parts.push(`sala=${encodeURIComponent(genValidCode(rng))}`);
        else if (salaKind === 2) parts.push(`sala=${encodeURIComponent(genInvalidCode(rng))}`);
        else if (salaKind === 3) parts.push('sala=');
        parts.splice(randInt(rng, 0, parts.length), 0, 'autostart=1');
        return `?${parts.join('&')}`;
      },
      (query) => {
        assert.deepEqual(shouldOfferInvite(query), { kind: 'absent' });
      },
    );
  });

  // Feature: entrar-con-qr, Property 8: Los códigos generados son válidos
  // **Validates: Requirements 12.2**
  it('Property 8: los códigos generados son válidos', () => {
    runProperty(
      'Property 8',
      () => generateRoomCode(),
      (code) => {
        assert.ok(isValidRoomCode(code), `código no válido: ${code}`);
      },
      200,
    );
  });
});
