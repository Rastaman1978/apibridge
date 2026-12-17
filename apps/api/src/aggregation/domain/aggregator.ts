export interface SourceValue {
  source: string;
  value: number;
}

export interface AggregationOptions {
  minSources: number;
  maxDeviation: number; // fracción: 0.02 = 2 %
}

export interface AggregationResult {
  value: number;
  method: 'median';
  participants: SourceValue[];
  discarded: SourceValue[];
}

export class InsufficientSourcesError extends Error {
  constructor(valid: number, required: number) {
    super(`Fuentes válidas insuficientes: ${valid} de ${required} requeridas`);
    this.name = 'InsufficientSourcesError';
  }
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function deviation(value: number, reference: number): number {
  return reference === 0
    ? Math.abs(value)
    : Math.abs(value - reference) / Math.abs(reference);
}

export function aggregateMedian(
  inputs: SourceValue[],
  options: AggregationOptions,
): AggregationResult {
  const invalid = inputs.filter((i) => !Number.isFinite(i.value));
  const valid = inputs.filter((i) => Number.isFinite(i.value));

  if (valid.length < options.minSources) {
    throw new InsufficientSourcesError(valid.length, options.minSources);
  }

  // Primera pasada: mediana de todas las fuentes válidas.
  const reference = median(valid.map((v) => v.value));

  // Descartamos las fuentes que se alejan demasiado del consenso.
  const participants = valid.filter(
    (v) => deviation(v.value, reference) <= options.maxDeviation,
  );
  const outliers = valid.filter(
    (v) => deviation(v.value, reference) > options.maxDeviation,
  );

  if (participants.length < options.minSources) {
    throw new InsufficientSourcesError(
      participants.length,
      options.minSources,
    );
  }

  return {
    value: median(participants.map((p) => p.value)),
    method: 'median',
    participants,
    discarded: [...outliers, ...invalid],
  };
}