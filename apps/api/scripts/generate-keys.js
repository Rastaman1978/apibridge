const { generateKeyPairSync } = require('node:crypto');

const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const priv = privateKey.export({ type: 'pkcs8', format: 'pem' });
const pub = publicKey.export({ type: 'spki', format: 'pem' });

// En base64 para que cada clave quepa en una sola línea del .env
const b64 = (s) => Buffer.from(s).toString('base64');

console.log('Copia estas dos líneas en apps/api/.env');
console.log('Nunca las subas a GitHub ni las compartas.\n');
console.log(`SIGNING_PRIVATE_KEY_B64=${b64(priv)}`);
console.log(`SIGNING_PUBLIC_KEY_B64=${b64(pub)}`);
