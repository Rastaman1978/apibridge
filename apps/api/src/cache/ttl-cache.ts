// Caché de un solo valor con vencimiento (TTL).
// El reloj es inyectable para poder probarla sin esperar tiempo real.
export class TtlCache<T> {
  private entry?: { value: T; expiresAt: number };
  private inFlight?: Promise<T>;

  constructor(
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  async getOrLoad(loader: () => Promise<T>): Promise<T> {
    if (this.entry && this.entry.expiresAt > this.now()) {
      return this.entry.value;
    }
    // Si ya hay una carga en curso, todos esperan la misma.
    if (this.inFlight) {
      return this.inFlight;
    }
    this.inFlight = loader()
      .then((value) => {
        this.entry = { value, expiresAt: this.now() + this.ttlMs };
        return value;
      })
      .finally(() => {
        this.inFlight = undefined;
      });
    return this.inFlight;
  }
}
