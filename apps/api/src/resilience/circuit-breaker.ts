export class CircuitOpenError extends Error {
  constructor() {
    super('Circuito abierto: la fuente está en pausa temporal');
    this.name = 'CircuitOpenError';
  }
}

export type CircuitState = 'closed' | 'open' | 'half_open';

export interface CircuitBreakerOptions {
  failureThreshold: number; // fallos seguidos para abrir el circuito
  cooldownMs: number; // pausa antes de permitir una llamada de prueba
}

export class CircuitBreaker {
  private failures = 0;
  private openedAt?: number;
  private trialInFlight = false;

  constructor(
    private readonly options: CircuitBreakerOptions,
    private readonly now: () => number = Date.now,
  ) {}

  get state(): CircuitState {
    if (this.openedAt === undefined) return 'closed';
    return this.now() - this.openedAt >= this.options.cooldownMs
      ? 'half_open'
      : 'open';
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    const state = this.state;

    if (state === 'open') {
      throw new CircuitOpenError();
    }
    if (state === 'half_open') {
      // Solo una llamada de prueba a la vez.
      if (this.trialInFlight) throw new CircuitOpenError();
      this.trialInFlight = true;
    }

    try {
      const result = await fn();
      this.failures = 0;
      this.openedAt = undefined;
      return result;
    } catch (error) {
      if (state === 'half_open') {
        this.openedAt = this.now();
      } else {
        this.failures++;
        if (this.failures >= this.options.failureThreshold) {
          this.openedAt = this.now();
        }
      }
      throw error;
    } finally {
      if (state === 'half_open') this.trialInFlight = false;
    }
  }
}
