import { afterEach, describe, expect, it, vi } from 'vitest';

const generateContent = vi.fn(() => Promise.resolve({ text: '{"ok":true}' }));
vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn(function GoogleGenAI() {
    return { models: { generateContent } };
  }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('productionDeps', () => {
  it('has no AI without a key, and reuses one instance', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const { productionDeps } = await import('./deps');
    const deps = productionDeps();
    expect(deps.generate).toBeNull();
    expect(productionDeps()).toBe(deps);
  });

  it('wires Gemini with JSON output when a key is set', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    const { productionDeps } = await import('./deps');
    const generate = productionDeps().generate;
    const text = await generate?.({
      model: 'm',
      system: 's',
      prompt: 'p',
      jsonSchema: {},
      signal: new AbortController().signal,
    });
    expect(text).toBe('{"ok":true}');
    const call = (generateContent.mock.calls[0] as unknown[])[0] as {
      model: string;
      config: { responseMimeType: string };
    };
    expect(call.model).toBe('m');
    expect(call.config.responseMimeType).toBe('application/json');
  });
});
