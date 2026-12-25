import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

export type Resolver = (hostname: string) => Promise<string[]>;

export interface UrlGuardOptions {
  resolve?: Resolver;
  allowedPorts?: number[];
}

export interface SafeUrl {
  url: URL;
  addresses: string[];
}

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeUrlError';
  }
}

// Rangos que nunca deben ser destino de una petición saliente.
const blocked = new BlockList();
const blockedV4: [string, number][] = [
  ['0.0.0.0', 8], // "esta red"
  ['10.0.0.0', 8], // privada
  ['100.64.0.0', 10], // CGNAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // enlace local y metadatos de la nube
  ['172.16.0.0', 12], // privada
  ['192.0.0.0', 24],
  ['192.0.2.0', 24], // documentación
  ['192.168.0.0', 16], // privada
  ['198.18.0.0', 15], // pruebas de red
  ['198.51.100.0', 24], // documentación
  ['203.0.113.0', 24], // documentación
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reservada
];
const blockedV6: [string, number][] = [
  ['::', 128], // sin especificar
  ['::1', 128], // loopback
  ['64:ff9b::', 96], // NAT64: contiene una IPv4
  ['100::', 64], // descarte
  ['2001:db8::', 32], // documentación
  ['2002::', 16], // 6to4: contiene una IPv4
  ['fc00::', 7], // privada
  ['fe80::', 10], // enlace local
  ['ff00::', 8], // multicast
];
for (const [net, prefix] of blockedV4) blocked.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of blockedV6) blocked.addSubnet(net, prefix, 'ipv6');

export function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 0) return false;
  // BlockList también aplica las reglas IPv4 a direcciones ::ffff:a.b.c.d
  return !blocked.check(address, version === 4 ? 'ipv4' : 'ipv6');
}

const defaultResolve: Resolver = async (hostname) => {
  const records = await lookup(hostname, { all: true });
  return records.map((r) => r.address);
};

export async function validateWebhookUrl(
  raw: string,
  options: UrlGuardOptions = {},
): Promise<SafeUrl> {
  const resolve = options.resolve ?? defaultResolve;
  const allowedPorts = options.allowedPorts ?? [443];

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError('URL inválida');
  }

  if (url.protocol !== 'https:') {
    throw new UnsafeUrlError('Solo se permite https');
  }
  if (url.username || url.password) {
    throw new UnsafeUrlError('La URL no puede incluir usuario ni contraseña');
  }
  const port = url.port === '' ? 443 : Number(url.port);
  if (!allowedPorts.includes(port)) {
    throw new UnsafeUrlError('Puerto no permitido');
  }

  // URL ya normaliza IPs disfrazadas (decimal, hexadecimal, octal) a su forma estándar.
  const host = url.hostname
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '')
    .toLowerCase();

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new UnsafeUrlError('Host no permitido');
  }

  let addresses: string[];
  if (isIP(host)) {
    addresses = [host];
  } else {
    try {
      addresses = await resolve(host);
    } catch {
      throw new UnsafeUrlError('No se pudo resolver el host');
    }
  }
  if (addresses.length === 0) {
    throw new UnsafeUrlError('No se pudo resolver el host');
  }

  // Basta una dirección no pública para rechazar: el atacante controla el DNS.
  if (!addresses.every((a) => isPublicAddress(a))) {
    throw new UnsafeUrlError('La URL apunta a una dirección no permitida');
  }

  return { url, addresses };
}
