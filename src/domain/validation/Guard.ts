/**
 * Guard — domain precondition assertions.
 * All methods throw descriptive errors on violation.
 * Zero external dependencies.
 */

export const Guard = {
  againstNullOrUndefined<T>(value: T | null | undefined, label: string): asserts value is T {
    if (value === null || value === undefined) {
      throw new Error(`Guard: '${label}' must not be null or undefined.`);
    }
  },

  againstNullOrEmpty(value: string | null | undefined, label: string): asserts value is string {
    if (value === null || value === undefined || value.trim() === '') {
      throw new Error(`Guard: '${label}' must not be null, undefined, or empty.`);
    }
  },

  againstNonPositive(value: number, label: string): void {
    if (value <= 0) {
      throw new Error(`Guard: '${label}' must be a positive number. Got: ${value}`);
    }
  },

  againstNegative(value: number, label: string): void {
    if (value < 0) {
      throw new Error(`Guard: '${label}' must be non-negative. Got: ${value}`);
    }
  },

  againstNonInteger(value: number, label: string): void {
    if (!Number.isInteger(value)) {
      throw new Error(`Guard: '${label}' must be an integer. Got: ${value}`);
    }
  },

  isOneOf<T>(value: T, allowedValues: readonly T[], label: string): void {
    if (!allowedValues.includes(value)) {
      throw new Error(
        `Guard: '${label}' must be one of [${allowedValues.join(', ')}]. Got: '${value}'`
      );
    }
  },

  isValidDate(value: unknown, label: string): asserts value is Date {
    if (!(value instanceof Date) || isNaN(value.getTime())) {
      throw new Error(`Guard: '${label}' must be a valid Date. Got: ${value}`);
    }
  },

  isInRange(value: number, min: number, max: number, label: string): void {
    if (value < min || value > max) {
      throw new Error(
        `Guard: '${label}' must be between ${min} and ${max} (inclusive). Got: ${value}`
      );
    }
  },
};
