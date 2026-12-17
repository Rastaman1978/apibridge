import { aggregateMedian, InsufficientSourcesError } from './aggregator';

const opts = { minSources: 2, maxDeviation: 0.02 };

describe('aggregateMedian', () => {
  it('devuelve la mediana con un número impar de fuentes', () => {
    const result = aggregateMedian(
      [
        { source: 'a', value: 48043 },
        { source: 'b', value: 48053.85 },
        { source: 'c', value: 48046.485 },
      ],
      opts,
    );
    expect(result.value).toBe(48046.485);
    expect(result.participants).toHaveLength(3);
    expect(result.discarded).toHaveLength(0);
  });

  it('promedia los dos valores centrales con un número par de fuentes', () => {
    const result = aggregateMedian(
      [
        { source: 'a', value: 100 },
        { source: 'b', value: 102 },
      ],
      opts,
    );
    expect(result.value).toBe(101);
  });

  it('descarta una fuente que se desvía más del máximo permitido', () => {
    const result = aggregateMedian(
      [
        { source: 'a', value: 48000 },
        { source: 'b', value: 48010 },
        { source: 'rota', value: 60000 },
      ],
      opts,
    );
    expect(result.value).toBe(48005);
    expect(result.discarded.map((d) => d.source)).toEqual(['rota']);
  });

  it('ignora valores no numéricos y los reporta como descartados', () => {
    const result = aggregateMedian(
      [
        { source: 'a', value: 100 },
        { source: 'b', value: 101 },
        { source: 'mala', value: NaN },
      ],
      opts,
    );
    expect(result.participants).toHaveLength(2);
    expect(result.discarded.map((d) => d.source)).toEqual(['mala']);
  });

  it('lanza error si hay menos fuentes que el mínimo', () => {
    expect(() =>
      aggregateMedian([{ source: 'a', value: 100 }], opts),
    ).toThrow(InsufficientSourcesError);
  });

  it('lanza error si tras descartar quedan menos fuentes que el mínimo', () => {
    expect(() =>
      aggregateMedian(
        [
          { source: 'a', value: 100 },
          { source: 'b', value: 200 },
          { source: 'c', value: 300 },
        ],
        { minSources: 3, maxDeviation: 0.1 },
      ),
    ).toThrow(InsufficientSourcesError);
  });
});