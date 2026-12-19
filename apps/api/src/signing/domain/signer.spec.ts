import {
  canonicalize,
  generateKeyPair,
  signPayload,
  verifyPayload,
} from './signer';

const payload = {
  asset: 'BTC',
  value: 45668,
  participants: [{ source: 'coingecko', value: 45668 }],
};

describe('signer', () => {
  it('verifica una firma válida', () => {
    const keys = generateKeyPair();
    const signature = signPayload(payload, keys.privateKey);
    expect(verifyPayload(payload, signature, keys.publicKey)).toBe(true);
  });

  it('detecta si el valor fue alterado', () => {
    const keys = generateKeyPair();
    const signature = signPayload(payload, keys.privateKey);
    const tampered = { ...payload, value: 99999 };
    expect(verifyPayload(tampered, signature, keys.publicKey)).toBe(false);
  });

  it('rechaza una firma hecha con otra clave', () => {
    const real = generateKeyPair();
    const impostor = generateKeyPair();
    const signature = signPayload(payload, impostor.privateKey);
    expect(verifyPayload(payload, signature, real.publicKey)).toBe(false);
  });

  it('no depende del orden de las claves del objeto', () => {
    const keys = generateKeyPair();
    const signature = signPayload({ a: 1, b: 2 }, keys.privateKey);
    expect(verifyPayload({ b: 2, a: 1 }, signature, keys.publicKey)).toBe(true);
  });

  it('devuelve false con una firma mal formada, sin lanzar error', () => {
    const keys = generateKeyPair();
    expect(verifyPayload(payload, 'no-es-una-firma', keys.publicKey)).toBe(
      false,
    );
  });

  it('canonicalize ordena las claves y omite undefined', () => {
    expect(canonicalize({ b: 1, a: undefined, c: [2, 1] })).toBe(
      '{"b":1,"c":[2,1]}',
    );
  });
});