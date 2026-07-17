import { describe, it, expect } from 'vitest';
import { parseSuggestions } from '../lib/parse';

describe('parseSuggestions', () => {
  it('parses a clean JSON array', () => {
    expect(parseSuggestions('["one", "two"]')).toEqual(['one', 'two']);
  });

  it('parses a JSON array wrapped in ```json fences', () => {
    expect(parseSuggestions('```json\n["a", "b", "c"]\n```')).toEqual(['a', 'b', 'c']);
  });

  it('parses a JSON array surrounded by prose', () => {
    expect(parseSuggestions('Here are the options:\n["hola", "buenas"]\nHope that helps.'))
      .toEqual(['hola', 'buenas']);
  });

  it('trims items and drops empty ones', () => {
    expect(parseSuggestions('[" padded ", "", "ok"]')).toEqual(['padded', 'ok']);
  });

  it('keeps suggestions that themselves contain brackets', () => {
    expect(parseSuggestions('["array[0] is fine", "b"]')).toEqual(['array[0] is fine', 'b']);
  });

  it('coerces non-string array items to strings', () => {
    expect(parseSuggestions('[1, "two"]')).toEqual(['1', 'two']);
  });

  it('recovers the array when trailing prose contains brackets', () => {
    expect(parseSuggestions('["one", "two"]\n\nAs seen in [1], these are the best options.'))
      .toEqual(['one', 'two']);
  });

  it('recovers the array when leading prose contains brackets', () => {
    expect(parseSuggestions('Per the style guide [see: rules]: ["one", "two"]'))
      .toEqual(['one', 'two']);
  });

  it('handles escaped quotes inside suggestions', () => {
    expect(parseSuggestions('["she said \\"hi\\" [sic]", "b"]'))
      .toEqual(['she said "hi" [sic]', 'b']);
  });

  it('falls back to plain text when the reply is not JSON', () => {
    expect(parseSuggestions('Just a plain answer')).toEqual(['Just a plain answer']);
  });

  it('falls back to cleaned text when the JSON array is truncated', () => {
    const truncated = '["a long suggestion that got cut';
    expect(parseSuggestions(truncated)).toEqual([truncated]);
  });

  it('strips code fences in the plain-text fallback', () => {
    expect(parseSuggestions('```json\nnot actually json\n```')).toEqual(['not actually json']);
  });

  it('falls back to plain text for an empty JSON array', () => {
    expect(parseSuggestions('[] nothing found')).toEqual(['[] nothing found']);
  });

  it('throws on an empty reply', () => {
    expect(() => parseSuggestions('')).toThrow('empty response');
  });

  it('throws when only fences remain after cleaning', () => {
    expect(() => parseSuggestions('```json\n```')).toThrow('empty response');
  });
});
