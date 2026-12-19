import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
} from 'node:crypto';

export interface KeyPairPem {
  privateKey: string;
  publicKey: string;
}

// Serialización estable: mismas claves en el mismo orden, siempre.
// Sin esto, el mismo dato podría producir bytes distintos y la firma no coincidiría.
export function canonicalize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value
      .map((v) => (v === undefined ? 'null' : canonicalize(v)))
      .join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${canonicalize(obj[k])}`)
    .join(',')}}`;
}

export function generateKeyPair(): KeyPairPem {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  return {
    privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }) as string,
    publicKey: publicKey.export({ type: 'spki', format: 'pem' }) as string,
  };
}

export function signPayload(payload: unknown, privateKeyPem: string): string {
  const data = Buffer.from(canonicalize(payload));
  return sign(null, data, createPrivateKey(privateKeyPem)).toString('base64');
}

export function verifyPayload(
  payload: unknown,
  signatureBase64: string,
  publicKeyPem: string,
): boolean {
  try {
    const data = Buffer.from(canonicalize(payload));
    return verify(
      null,
      data,
      createPublicKey(publicKeyPem),
      Buffer.from(signatureBase64, 'base64'),
    );
  } catch {
    return false;
  }
}