import { UnsafeUrlError } from '../security/url-guard';
import { SendResult } from './webhook-sender';

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number) => Promise<void>; // inyectable para pruebas
}

export interface DeliveryOutcome {
  delivered: boolean;
  attempts: number;
  lastStatus?: number;
  lastError?: string;
  gaveUp: 'none' | 'non_retryable' | 'max_attempts';
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

const realSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function deliverWithRetry(
  send: () => Promise<SendResult>,
  options: RetryOptions = {},
): Promise<DeliveryOutcome> {
  const maxAttempts = options.maxAttempts ?? 4;
  const baseDelayMs = options.baseDelayMs ?? 1000;
  const maxDelayMs = options.maxDelayMs ?? 30_000;
  const sleep = options.sleep ?? realSleep;

  let lastStatus: number | undefined;
  let lastError: string | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const result = await send();
      lastStatus = result.status;
      lastError = undefined;
      if (result.delivered) {
        return { delivered: true, attempts: attempt, lastStatus, gaveUp: 'none' };
      }
      if (!isRetryableStatus(result.status)) {
        return {
          delivered: false,
          attempts: attempt,
          lastStatus,
          gaveUp: 'non_retryable',
        };
      }
    } catch (error) {
      // Una URL insegura no se arregla reintentando.
      if (error instanceof UnsafeUrlError) {
        return {
          delivered: false,
          attempts: attempt,
          lastError: error.message,
          gaveUp: 'non_retryable',
        };
      }
      lastStatus = undefined;
      lastError = (error as Error).message;
    }

    if (attempt < maxAttempts) {
      await sleep(Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs));
    }
  }

  return {
    delivered: false,
    attempts: maxAttempts,
    lastStatus,
    lastError,
    gaveUp: 'max_attempts',
  };
}
