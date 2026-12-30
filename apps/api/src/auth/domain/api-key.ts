import { createHash, randomBytes } from 'node:crypto';

const FORMAT = /^apb_[A-Za-z0-9_-]{43}$/;

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

// La clave en claro se entrega una sola vez; solo se guarda el hash.
export function generateApiKey(): { key: string; hash: string } {
  const key = `apb_${randomBytes(32).toString('base64url')}`;
  return { key, hash: hashApiKey(key) };
}

export function isWellFormedApiKey(value: unknown): value is string {
  return typeof value === 'string' && FORMAT.test(value);
}
