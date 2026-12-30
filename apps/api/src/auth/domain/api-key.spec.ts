import { generateApiKey, hashApiKey, isWellFormedApiKey } from './api-key';

describe('api-key', () => {
  it('genera una clave con el formato esperado', () => {
    expect(isWellFormedApiKey(generateApiKey().key)).toBe(true);
  });

  it('genera claves distintas cada vez', () => {
    expect(generateApiKey().key).not.toBe(generateApiKey().key);
  });

  it('el hash corresponde a la clave y no la contiene', () => {
    const { key, hash } = generateApiKey();
    expect(hashApiKey(key)).toBe(hash);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(key);
  });

  it('claves distintas dan hashes distintos', () => {
    expect(hashApiKey('a')).not.toBe(hashApiKey('b'));
  });

  it('rechaza valores mal formados', () => {
    for (const value of [undefined, 123, '', 'apb_corta', 'x'.repeat(47)]) {
      expect(isWellFormedApiKey(value)).toBe(false);
    }
  });
});
