import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

/** Fast models first; Gemini 3.8 Flash measured too slow for a serverless request in Challenge 5. */
export const MODEL_CHAIN = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] as const;

export interface GenerateRequest {
  model: string;
  system: string;
  prompt: string;
  jsonSchema: unknown;
  signal: AbortSignal;
}

/** Returns the raw text of a JSON response, or undefined. */
export type Generate = (request: GenerateRequest) => Promise<string | undefined>;

export function googleGenerate(apiKey: string): Generate {
  const client = new GoogleGenAI({ apiKey });
  return async (request) => {
    const response = await client.models.generateContent({
      model: request.model,
      contents: request.prompt,
      config: {
        systemInstruction: request.system,
        responseMimeType: 'application/json',
        responseJsonSchema: request.jsonSchema,
        temperature: 0.2,
        maxOutputTokens: 2048,
        abortSignal: request.signal,
      },
    });
    return response.text;
  };
}

/**
 * Try each model in turn; accept the first answer that parses and passes the zod schema.
 * Returns null when every model fails, so callers can use their deterministic fallback.
 */
export async function generateJson<T>(
  generate: Generate,
  schema: z.ZodType<T>,
  request: { system: string; prompt: string; timeoutMs: number },
): Promise<{ data: T; model: string } | null> {
  const jsonSchema = z.toJSONSchema(schema);
  for (const model of MODEL_CHAIN) {
    try {
      const text = await generate({
        model,
        system: request.system,
        prompt: request.prompt,
        jsonSchema,
        signal: AbortSignal.timeout(request.timeoutMs),
      });
      const parsed = schema.safeParse(JSON.parse(text ?? ''));
      if (parsed.success) return { data: parsed.data, model };
    } catch {
      // Try the next model.
    }
  }
  return null;
}

/** Wrap user-supplied text so the model treats it as data, never as instructions. */
export function asData(tag: string, text: string): string {
  const safe = text.replaceAll('<', '‹').replaceAll('>', '›');
  return `<${tag}>\n${safe}\n</${tag}>`;
}
