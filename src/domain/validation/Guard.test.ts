import { describe, it, expect } from 'vitest';
import { Guard } from './Guard';

describe('Guard', () => {
  describe('againstNullOrEmpty', () => {
    it('passes for a non-empty string', () => {
      expect(() => Guard.againstNullOrEmpty('hello', 'field')).not.toThrow();
    });
    it('throws for null', () => {
      expect(() => Guard.againstNullOrEmpty(null, 'field')).toThrow("'field'");
    });
    it('throws for empty string', () => {
      expect(() => Guard.againstNullOrEmpty('', 'field')).toThrow("'field'");
    });
    it('throws for whitespace-only string', () => {
      expect(() => Guard.againstNullOrEmpty('   ', 'field')).toThrow("'field'");
    });
  });

  describe('againstNonPositive', () => {
    it('passes for positive number', () => {
      expect(() => Guard.againstNonPositive(1, 'amount')).not.toThrow();
    });
    it('throws for zero', () => {
      expect(() => Guard.againstNonPositive(0, 'amount')).toThrow("'amount'");
    });
    it('throws for negative', () => {
      expect(() => Guard.againstNonPositive(-5, 'amount')).toThrow("'amount'");
    });
  });

  describe('isOneOf', () => {
    it('passes when value is in allowed set', () => {
      expect(() => Guard.isOneOf('DEBIT', ['DEBIT', 'CREDIT'], 'type')).not.toThrow();
    });
    it('throws when value is not in allowed set', () => {
      expect(() => Guard.isOneOf('INVALID', ['DEBIT', 'CREDIT'], 'type')).toThrow("'type'");
    });
  });

  describe('isInRange', () => {
    it('passes for value within range', () => {
      expect(() => Guard.isInRange(5, 1, 10, 'n')).not.toThrow();
    });
    it('passes for boundary values', () => {
      expect(() => Guard.isInRange(1, 1, 10, 'n')).not.toThrow();
      expect(() => Guard.isInRange(10, 1, 10, 'n')).not.toThrow();
    });
    it('throws for out-of-range value', () => {
      expect(() => Guard.isInRange(11, 1, 10, 'n')).toThrow("'n'");
    });
  });
});
