import { EventEmitter } from 'node:events';
import type { RequestOptions } from 'node:https';
import { UnsafeUrlError } from '../security/url-guard';
import { RequestFn, sendWebhook } from './webhook-sender';

const publicResolver = () => Promise.resolve(['8.8.8.8']);
const body = '{"valor":1}';

class FakeRequest extends EventEmitter {
  written = '';
  end(chunk?: string) {
    if (chunk) this.written += chunk;
  }
  destroy(err?: Error) {
    if (err) this.emit('error', err);
  }
}

function fakeTransport(behavior: {
  status?: number;
  body?: string;
  hang?: boolean;
}) {
  const calls: { options: RequestOptions; req: FakeRequest }[] = [];
  const requestFn = ((
    options: RequestOptions,
    callback: (res: unknown) => void,
  ) => {
    const req = new FakeRequest();
    calls.push({ options, req });
    if (!behavior.hang) {
      setImmediate(() => {
        const res = Object.assign(new EventEmitter(), {
          statusCode: behavior.status ?? 200,
        });
        callback(res);
        if (behavior.body) res.emit('data', Buffer.from(behavior.body));
        res.emit('end');
      });
    }
    return req;
  }) as unknown as RequestFn;
  return { requestFn, calls };
}

describe('sendWebhook', () => {
  it('entrega con 200 y envía cabeceras y cuerpo', async () => {
    const { requestFn, calls } = fakeTransport({ status: 200 });
    const result = await sendWebhook('https://miapp.com/hook', body, {
      idempotencyKey: 'exec-1',
      resolve: publicResolver,
      requestFn,
    });

    expect(result).toEqual({ status: 200, delivered: true });
    expect(calls[0].options.method).toBe('POST');
    expect(calls[0].options.headers).toMatchObject({
      'Idempotency-Key': 'exec-1',
      'Content-Type': 'application/json',
    });
    expect(calls[0].req.written).toBe(body);
  });

  it('se conecta a la IP ya validada y no vuelve a resolver el nombre', async () => {
    const { requestFn, calls } = fakeTransport({});
    await sendWebhook('https://miapp.com/hook', body, {
      idempotencyKey: 'k',
      resolve: publicResolver,
      requestFn,
    });

    const lookup = calls[0].options.lookup as unknown as (
      host: string,
      opts: object,
      cb: (...args: unknown[]) => void,
    ) => void;

    const single = jest.fn();
    lookup('miapp.com', {}, single);
    expect(single).toHaveBeenCalledWith(null, '8.8.8.8', 4);

    const all = jest.fn();
    lookup('miapp.com', { all: true }, all);
    expect(all).toHaveBeenCalledWith(null, [{ address: '8.8.8.8', family: 4 }]);
  });

  it('no sigue redirecciones: un 302 cuenta como no entregado', async () => {
    const { requestFn, calls } = fakeTransport({ status: 302 });
    const result = await sendWebhook('https://miapp.com/hook', body, {
      idempotencyKey: 'k',
      resolve: publicResolver,
      requestFn,
    });

    expect(result).toEqual({ status: 302, delivered: false });
    expect(calls).toHaveLength(1);
  });

  it('un 500 se informa como no entregado', async () => {
    const { requestFn } = fakeTransport({ status: 500 });
    const result = await sendWebhook('https://miapp.com/hook', body, {
      idempotencyKey: 'k',
      resolve: publicResolver,
      requestFn,
    });
    expect(result).toEqual({ status: 500, delivered: false });
  });

  it('rechaza una URL insegura sin hacer ninguna petición', async () => {
    const { requestFn, calls } = fakeTransport({});
    await expect(
      sendWebhook('http://localhost/hook', body, {
        idempotencyKey: 'k',
        requestFn,
      }),
    ).rejects.toThrow(UnsafeUrlError);
    expect(calls).toHaveLength(0);
  });

  it('falla si el receptor no responde a tiempo', async () => {
    const { requestFn } = fakeTransport({ hang: true });
    await expect(
      sendWebhook('https://miapp.com/hook', body, {
        idempotencyKey: 'k',
        resolve: publicResolver,
        requestFn,
        timeoutMs: 20,
      }),
    ).rejects.toThrow('Tiempo de espera agotado');
  });

  it('corta si la respuesta supera el tamaño máximo', async () => {
    const { requestFn } = fakeTransport({ body: 'x'.repeat(200) });
    await expect(
      sendWebhook('https://miapp.com/hook', body, {
        idempotencyKey: 'k',
        resolve: publicResolver,
        requestFn,
        maxResponseBytes: 100,
      }),
    ).rejects.toThrow('Respuesta demasiado grande');
  });
});
