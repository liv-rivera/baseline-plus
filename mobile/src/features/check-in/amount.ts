import type { FluidRange } from '../../lib/types.ts';

/** Reads a typed amount: a number, null when the box is empty, or undefined when it isn't one. */
export function readAmount(text: string, max: number): number | null | undefined {
  // Some keyboards type a comma for the decimal point.
  const value = text.trim().replace(',', '.').replace(/\.$/, '');
  if (value === '') return null;
  return /^\d+(\.\d{1,2})?$/.test(value) && Number(value) <= max ? Number(value) : undefined;
}

/** The range (1 to 4) an exact amount falls in. */
export const matchingRange = (ranges: FluidRange[], amount: number) =>
  ranges.filter((range) => amount >= range.from).length;
