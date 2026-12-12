import { describe, it, expect } from 'vitest';
import {
  estimateFraction,
  waitingPercent,
  updateExpectedMs,
  MAX_WAITING_PERCENT,
} from '../lib/progress';

describe('estimateFraction', () => {
  it('starts at zero', () => {
    expect(estimateFraction(0, 5000)).toBe(0);
  });

  it('advances linearly up to 80% at the expected duration', () => {
    expect(estimateFraction(2500, 5000)).toBeCloseTo(0.4);
    expect(estimateFraction(5000, 5000)).toBeCloseTo(0.8);
  });

  it('keeps growing past the expected duration without reaching 100%', () => {
    const late = estimateFraction(10000, 5000);
    const veryLate = estimateFraction(600000, 5000);
    expect(late).toBeGreaterThan(0.8);
    expect(veryLate).toBeGreaterThan(late);
    expect(veryLate).toBeLessThanOrEqual(1);
    expect(estimateFraction(20000, 5000)).toBeLessThan(1);
  });
});

describe('waitingPercent', () => {
  it('starts at the given percentage', () => {
    expect(waitingPercent(10, 0, 5000)).toBe(10);
  });

  it('never exceeds the waiting cap', () => {
    expect(waitingPercent(10, 10_000_000, 5000)).toBeLessThanOrEqual(MAX_WAITING_PERCENT);
  });
});

describe('updateExpectedMs', () => {
  it('uses the first measurement as is', () => {
    expect(updateExpectedMs(undefined, 4200)).toBe(4200);
  });

  it('averages a new measurement with the previous estimate', () => {
    expect(updateExpectedMs(4000, 8000)).toBe(6000);
  });
});
