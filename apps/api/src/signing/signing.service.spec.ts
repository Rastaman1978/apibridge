import { generateKeyPair } from './domain/signer';
import { SigningService } from './signing.service';

describe('SigningService', () => {
  const originalPrivate = process.env.SIGNING_PRIVATE_KEY_B64;
  const originalPublic = process.env.SIGNING_PUBLIC_KEY_B64;
  let service: SigningService;

  beforeAll(() => {
    const keys = generateKeyPair();
    process.env.SIGNING_PRIVATE_KEY_B64 = Buffer.from(keys.privateKey).toString('base64');
    process.env.SIGNING_PUBLIC_KEY_B64 = Buffer.from(keys.publicKey).toString('base64');
    service = new SigningService();
  });

  afterAll(() => {
    process.env.SIGNING_PRIVATE_KEY_B64 = originalPrivate;
    process.env.SIGNING_PUBLIC_KEY_B64 = originalPublic;
  });

  const report = { value: 48559.03, asset: 'BTC', unit: 'USD' };

  it('firma un resultado y la firma se verifica con la clave pública', () => {
    const envelope = service.sign(report);
    expect(envelope.algorithm).toBe('ed25519');
    expect(envelope.payload).toEqual(report);
    expect(service.verify(envelope)).toBe(true);
  });

  it('detecta si se altera el valor del payload', () => {
    const envelope = service.sign(report);
    const tampered = {
      ...envelope,
      payload: { ...envelope.payload, value: 1 },
    };
    expect(service.verify(tampered)).toBe(false);
  });

  it('detecta si se altera la hora de firma', () => {
    const envelope = service.sign(report);
    const tampered = { ...envelope, signedAt: '2000-01-01T00:00:00.000Z' };
    expect(service.verify(tampered)).toBe(false);
  });

  it('falla con un mensaje claro si falta una clave', () => {
    delete process.env.SIGNING_PRIVATE_KEY_B64;
    expect(() => new SigningService()).toThrow(
      'Falta la variable de entorno SIGNING_PRIVATE_KEY_B64',
    );
  });
});
