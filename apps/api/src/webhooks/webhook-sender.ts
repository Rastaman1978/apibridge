import { request as httpsRequest, RequestOptions } from 'node:https';
import type { ClientRequest, IncomingMessage } from 'node:http';
import { isIP } from 'node:net';
import { UrlGuardOptions, validateWebhookUrl } from '../security/url-guard';

export type RequestFn = (
  options: RequestOptions,
  callback: (res: IncomingMessage) => void,
) => ClientRequest;

export interface SendOptions extends UrlGuardOptions {
  idempotencyKey: string;
  timeoutMs?: number;
  maxResponseBytes?: number;
  requestFn?: RequestFn; // inyectable para pruebas
}

export interface SendResult {
  status: number;
  delivered: boolean;
}

export async function sendWebhook(
  rawUrl: string,
  body: string,
  options: SendOptions,
): Promise<SendResult> {
  const { url, addresses } = await validateWebhookUrl(rawUrl, options);
  const address = addresses[0];
  const family = isIP(address);
  const timeoutMs = options.timeoutMs ?? 5000;
  const maxBytes = options.maxResponseBytes ?? 64 * 1024;
  const doRequest = options.requestFn ?? (httpsRequest as RequestFn);

  // Siempre conectamos a la IP ya validada, sin volver a resolver el nombre.
  const pinnedLookup = (
    _hostname: string,
    lookupOptions: { all?: boolean },
    callback: (...args: unknown[]) => void,
  ): void => {
    if (lookupOptions && lookupOptions.all) {
      callback(null, [{ address, family }]);
    } else {
      callback(null, address, family);
    }
  };

  return new Promise<SendResult>((resolve, reject) => {
    let settled = false;
    let timer: NodeJS.Timeout | undefined;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      fn();
    };

    const req = doRequest(
      {
        protocol: 'https:',
        hostname: url.hostname.replace(/^\[|\]$/g, ''),
        port: url.port === '' ? 443 : Number(url.port),
        path: `${url.pathname}${url.search}`,
        method: 'POST',
        agent: false,
        lookup: pinnedLookup as unknown as RequestOptions['lookup'],
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          'Idempotency-Key': options.idempotencyKey,
          'User-Agent': 'APIBridge-Webhook/1',
        },
      },
      (res) => {
        let received = 0;
        res.on('data', (chunk: Buffer | string) => {
          received += chunk.length;
          if (received > maxBytes) {
            req.destroy(new Error('Respuesta demasiado grande'));
          }
        });
        res.on('end', () => {
          const status = res.statusCode ?? 0;
          // Las redirecciones (3xx) no se siguen: cuentan como no entregadas.
          finish(() =>
            resolve({ status, delivered: status >= 200 && status < 300 }),
          );
        });
        res.on('error', (e) => finish(() => reject(e)));
      },
    );

    timer = setTimeout(
      () => req.destroy(new Error('Tiempo de espera agotado')),
      timeoutMs,
    );
    req.on('error', (e) => finish(() => reject(e)));
    req.end(body);
  });
}
