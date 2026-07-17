import { describe, it, expect } from 'vitest';
import { isSingleWord, clampPosition } from '../lib/text';

describe('isSingleWord', () => {
  it('returns true for one word', () => {
    expect(isSingleWord('hola')).toBe(true);
  });

  it('returns true for one word with surrounding whitespace', () => {
    expect(isSingleWord('  hola\n')).toBe(true);
  });

  it('returns false for a phrase', () => {
    expect(isSingleWord('hola che')).toBe(false);
  });

  it('handles multiple spaces between words', () => {
    expect(isSingleWord('hola   che')).toBe(false);
  });
});

describe('clampPosition', () => {
  const vw = 1280;
  const vh = 800;

  it('returns the position unchanged when it fits', () => {
    expect(clampPosition(100, 200, vw, vh)).toEqual({ top: 100, left: 200 });
  });

  it('clamps to the bottom edge leaving room for the panel', () => {
    expect(clampPosition(790, 200, vw, vh)).toEqual({ top: vh - 320, left: 200 });
  });

  it('clamps to the right edge leaving room for the panel', () => {
    expect(clampPosition(100, 1270, vw, vh)).toEqual({ top: 100, left: vw - 400 });
  });

  it('never goes above the 10px margin', () => {
    expect(clampPosition(-50, -50, vw, vh)).toEqual({ top: 10, left: 10 });
  });

  it('prefers the top margin on tiny viewports', () => {
    expect(clampPosition(500, 500, 300, 200)).toEqual({ top: 10, left: 10 });
  });
});
