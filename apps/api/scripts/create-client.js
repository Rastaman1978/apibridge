const { appendFileSync } = require('node:fs');
const { PrismaClient } = require('@prisma/client');
const { generateApiKey } = require('../dist/auth/domain/api-key');

process.loadEnvFile('.env');

async function main() {
  const name = process.argv[2];
  if (!name || !/^[a-z0-9_-]+$/i.test(name)) {
    throw new Error('Uso: node scripts/create-client.js <nombre>');
  }
  const prisma = new PrismaClient();
  try {
    const { key, hash } = generateApiKey();
    await prisma.apiClient.create({ data: { name, keyHash: hash } });
    appendFileSync('.env', `\nAPI_KEY_${name.toUpperCase().replace(/-/g, '_')}=${key}\n`);
    console.log(`Cliente "${name}" creado. La clave quedó en apps/api/.env`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e.code === 'P2002' ? 'Ya existe un cliente con ese nombre' : e.message);
  process.exitCode = 1;
});
