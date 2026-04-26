/**
 * Money utilities — all monetary formatting and parsing.
 * Uses dinero.js for safe arithmetic.
 */
import { dinero, toDecimal, add, subtract, multiply, equal } from 'dinero.js';
import { CAD } from '@dinero.js/currencies';

export type Dinero = ReturnType<typeof dinero>;

/** Create a Dinero object from an integer cents value. */
export function fromCents(cents: number): Dinero {
  return dinero({ amount: cents, currency: CAD });
}

/** Format integer cents as a human-readable CAD currency string. */
export function formatCents(cents: number): string {
  const d = fromCents(cents);
  const decimal = toDecimal(d);
  const num = parseFloat(decimal);
  return new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: 'CAD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Parse a currency string or decimal string to integer cents.
 * Handles: "$1,234.56", "1234.56", "1234", "-12.50", "–12.50" (em-dash)
 * Returns null if the string cannot be parsed.
 */
export function parseCentsFromString(value: string): number | null {
  // Replace em-dash with hyphen, strip currency symbols and commas
  const cleaned = value
    .replace(/\u2013|\u2014/g, '-') // en-dash, em-dash → hyphen
    .replace(/[$,\s]/g, '');

  const num = parseFloat(cleaned);
  if (isNaN(num)) return null;

  // Round to 2 decimal places before converting to cents to avoid float drift
  return Math.round(num * 100);
}

/** Add two Dinero objects. */
export { add as addMoney, subtract as subtractMoney, multiply as multiplyMoney, equal as equalMoney };
