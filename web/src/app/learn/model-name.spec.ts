import { describe, expect, it } from 'vitest';
import { shortModelName } from './model-name';

describe('shortModelName', () => {
  it('leaves out the publisher, the variant and the sizes', () => {
    expect(shortModelName('nvidia/nemotron-3-ultra-550b-a55b:free')).toBe('nemotron-3-ultra');
    expect(shortModelName('meta-llama/llama-3.1-70b-instruct')).toBe('llama-3.1-70b-instruct');
    expect(shortModelName('mistralai/mixtral-8x7b')).toBe('mixtral');
  });

  it('keeps a name without any of them', () => {
    expect(shortModelName('big-pickle')).toBe('big-pickle');
    expect(shortModelName('qwen3:8b')).toBe('qwen3');
  });

  it('never makes a name empty', () => {
    expect(shortModelName('70b')).toBe('70b');
    expect(shortModelName('')).toBe('');
  });
});
