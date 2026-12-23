export type Point = { x: number; y: number };

/** Round numbers from 0 to at least `max`, in three to five steps. */
export function scaleTicks(max: number, inMinutes = false): number[] {
  const target = Math.max(max, 1);
  // Hours divide into 60s, so 90 or 120 minutes a step reads better than 100.
  const steps = inMinutes
    ? [1, 2, 5, 10, 15, 30, 60, 120, 180, 240, 360, 480]
    : Array.from({ length: 8 }, (_, power) => [1, 2, 2.5, 5].map((n) => n * 10 ** power))
        .flat()
        .filter(Number.isInteger);
  const step = steps.find((size) => target / size <= 4) ?? Math.ceil(target / 4);
  return Array.from({ length: Math.ceil(target / step) + 1 }, (_, i) => i * step);
}

/**
 * Round numbers around the readings, for numbers that never come near 0. `steps` are the
 * sizes to choose from: the smallest keeps ordinary wobble from looking like a big swing.
 */
export function fittedTicks(values: number[], steps: readonly number[]): number[] {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = (step: number) => {
    const from = Math.floor(low / step);
    return { from, count: Math.max(1, Math.ceil(high / step) - from) };
  };
  const step = steps.find((size) => span(size).count <= 4) ?? Math.ceil((high - low) / 3);
  const { from, count } = span(step);
  return Array.from({ length: count + 1 }, (_, i) => (from + i) * step);
}

export const minuteTick = (value: number) =>
  value === 0 ? '0' : value % 60 === 0 ? `${value / 60} h` : value > 60 ? `${Math.floor(value / 60)}h ${value % 60}` : `${value} m`;

/** "8k" keeps the scale narrow on a phone. */
export const numberTick = (value: number) => (value >= 1000 ? `${value / 1000}k` : String(value));

/** Splits days into runs with no gap, so the line never crosses a day without a record. */
export function runs<T extends { index: number }>(days: T[]): T[][] {
  const result: T[][] = [];
  for (const day of days) {
    const run = result.at(-1);
    if (run && run[run.length - 1].index === day.index - 1) run.push(day);
    else result.push([day]);
  }
  return result;
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * A smooth line through every point that never rises above or dips below its neighbours
 * (Fritsch and Carlson's monotone cubic, the curve the website's chart uses).
 */
export function smoothPath(points: Point[]): string {
  if (!points.length) return '';
  const slopes = points.slice(1).map((p, i) => (p.y - points[i].y) / (p.x - points[i].x));
  const tangents = points.map((_, i) => {
    const before = slopes[i - 1] ?? slopes[i];
    const after = slopes[i] ?? slopes[i - 1];
    if (before === undefined || before * after <= 0) return 0;
    return (2 * before * after) / (before + after);
  });
  return points
    .map((p, i) => {
      if (i === 0) return `M${round(p.x)},${round(p.y)}`;
      const previous = points[i - 1];
      const third = (p.x - previous.x) / 3;
      return `C${round(previous.x + third)},${round(previous.y + tangents[i - 1] * third)} ${round(p.x - third)},${round(p.y - tangents[i] * third)} ${round(p.x)},${round(p.y)}`;
    })
    .join(' ');
}
