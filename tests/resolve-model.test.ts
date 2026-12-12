import { describe, it, expect } from 'vitest';
import { resolveModel } from '../lib/ai/resolve-model';
import { getProvider } from '../lib/ai/registry';

const nearai = getProvider('nearai');
const listed = nearai.models[nearai.models.length - 1].value;

describe('resolveModel', () => {
  it('uses the default when nothing is saved', () => {
    expect(resolveModel(nearai)).toBe(nearai.defaultModel);
    expect(resolveModel(nearai, '  ')).toBe(nearai.defaultModel);
  });

  it('keeps a model that is in the list', () => {
    expect(resolveModel(nearai, listed)).toBe(listed);
  });

  it('jumps to the recommended default when the saved model was removed from the list', () => {
    expect(resolveModel(nearai, 'z-ai/glm-5.3-flash')).toBe(nearai.defaultModel);
  });

  it('keeps a model the user explicitly entered as custom', () => {
    expect(resolveModel(nearai, 'z-ai/glm-5.3-flash', true)).toBe('z-ai/glm-5.3-flash');
  });

  it('recommends a default that is part of every provider list', () => {
    for (const id of ['anthropic', 'openai', 'google', 'nearai']) {
      const p = getProvider(id);
      expect(p.models.some((m) => m.value === p.defaultModel)).toBe(true);
    }
  });
});
