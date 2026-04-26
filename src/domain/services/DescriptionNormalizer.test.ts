import { describe, it, expect } from 'vitest';
import { DescriptionNormalizer } from './DescriptionNormalizer';

describe('DescriptionNormalizer', () => {
  const { normalize } = DescriptionNormalizer;

  it('strips POS terminal IDs', () => {
    expect(normalize('TIM HORTONS #4921 POS 20240315')).toContain('Tim Hortons');
  });

  it('strips trailing province codes', () => {
    const result = normalize('TIM HORTONS ON');
    expect(result).not.toMatch(/\bON\b$/);
  });

  it('strips date patterns', () => {
    const result = normalize('NETFLIX 20240315');
    expect(result).not.toMatch(/\d{8}/);
  });

  it('applies title case', () => {
    expect(normalize('walmart supercenter')).toBe('Walmart Supercenter');
  });

  it('collapses multiple spaces', () => {
    expect(normalize('hello   world')).toBe('Hello World');
  });

  it('handles empty input gracefully', () => {
    expect(normalize('')).toBe('');
  });

  it('strips reference numbers', () => {
    const result = normalize('E-TRANSFER FROM J DOE REF#2948');
    expect(result).not.toContain('REF');
    expect(result).not.toContain('2948');
  });
});
