import { UnsafeUrlError, validateWebhookUrl } from './url-guard';

const publicResolver = () => Promise.resolve(['8.8.8.8']);

describe('validateWebhookUrl', () => {
  it('acepta una URL https que resuelve a una IP pública', async () => {
    const result = await validateWebhookUrl('https://miapp.com/hook', {
      resolve: publicResolver,
    });
    expect(result.url.hostname).toBe('miapp.com');
    expect(result.addresses).toEqual(['8.8.8.8']);
  });

  it('acepta una IPv6 pública escrita directamente', async () => {
    const result = await validateWebhookUrl(
      'https://[2606:4700:4700::1111]/hook',
    );
    expect(result.addresses).toEqual(['2606:4700:4700::1111']);
  });

  it('rechaza http', async () => {
    await expect(
      validateWebhookUrl('http://miapp.com/hook', { resolve: publicResolver }),
    ).rejects.toThrow(UnsafeUrlError);
  });

  it('rechaza una URL mal formada', async () => {
    await expect(validateWebhookUrl('no es una url')).rejects.toThrow(
      UnsafeUrlError,
    );
  });

  it('rechaza URLs con usuario y contraseña', async () => {
    await expect(
      validateWebhookUrl('https://usuario:clave@miapp.com/hook', {
        resolve: publicResolver,
      }),
    ).rejects.toThrow(UnsafeUrlError);
  });

  it('rechaza puertos no permitidos y acepta los configurados', async () => {
    await expect(
      validateWebhookUrl('https://miapp.com:8080/hook', {
        resolve: publicResolver,
      }),
    ).rejects.toThrow(UnsafeUrlError);

    const ok = await validateWebhookUrl('https://miapp.com:8443/hook', {
      resolve: publicResolver,
      allowedPorts: [443, 8443],
    });
    expect(ok.url.port).toBe('8443');
  });

  it('rechaza localhost sin consultar el DNS', async () => {
    const resolve = jest.fn(publicResolver);
    await expect(
      validateWebhookUrl('https://localhost/hook', { resolve }),
    ).rejects.toThrow(UnsafeUrlError);
    await expect(
      validateWebhookUrl('https://api.localhost/hook', { resolve }),
    ).rejects.toThrow(UnsafeUrlError);
    expect(resolve).not.toHaveBeenCalled();
  });

  it.each([
    'https://127.0.0.1/hook',
    'https://10.0.0.5/hook',
    'https://192.168.1.1/hook',
    'https://172.16.0.1/hook',
    'https://169.254.169.254/latest/meta-data',
    'https://0.0.0.0/hook',
  ])('rechaza la IPv4 privada o reservada %s', async (url) => {
    await expect(validateWebhookUrl(url)).rejects.toThrow(UnsafeUrlError);
  });

  it.each([
    'https://[::1]/hook',
    'https://[fc00::1]/hook',
    'https://[fe80::1]/hook',
    'https://[::ffff:127.0.0.1]/hook',
    'https://[::ffff:10.0.0.1]/hook',
  ])('rechaza la IPv6 privada o reservada %s', async (url) => {
    await expect(validateWebhookUrl(url)).rejects.toThrow(UnsafeUrlError);
  });

  it.each([
    'https://2130706433/hook',
    'https://0x7f.0.0.1/hook',
    'https://0177.0.0.1/hook',
    'https://127.1/hook',
  ])('rechaza la IPv4 disfrazada %s', async (url) => {
    await expect(validateWebhookUrl(url)).rejects.toThrow(UnsafeUrlError);
  });

  it('rechaza un nombre que resuelve a una IP privada', async () => {
    await expect(
      validateWebhookUrl('https://trampa.ejemplo.com/hook', {
        resolve: () => Promise.resolve(['10.0.0.1']),
      }),
    ).rejects.toThrow(UnsafeUrlError);
  });

  it('rechaza si cualquiera de las direcciones resueltas es privada', async () => {
    await expect(
      validateWebhookUrl('https://mixto.ejemplo.com/hook', {
        resolve: () => Promise.resolve(['8.8.8.8', '127.0.0.1']),
      }),
    ).rejects.toThrow(UnsafeUrlError);
  });

  it('rechaza si el host no resuelve a ninguna dirección', async () => {
    await expect(
      validateWebhookUrl('https://nada.ejemplo.com/hook', {
        resolve: () => Promise.resolve([]),
      }),
    ).rejects.toThrow(UnsafeUrlError);
    await expect(
      validateWebhookUrl('https://error.ejemplo.com/hook', {
        resolve: () => Promise.reject(new Error('ENOTFOUND')),
      }),
    ).rejects.toThrow(UnsafeUrlError);
  });
});
