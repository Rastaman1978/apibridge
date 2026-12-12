export async function fetchJson(
  url: string,
  timeoutMs = 5000,
): Promise<unknown> {
  const response = await globalThis.fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} desde ${new URL(url).host}`);
  }
  return response.json();
}

// Las APIs externas no son de fiar: validamos todo número que recibimos.
export function parsePositiveNumber(value: unknown): number {
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) {
    throw new Error('Valor numérico inválido en la respuesta');
  }
  return n;
}