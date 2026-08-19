import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';

export const DEFAULT_OPENAI_MODEL = 'gpt-4.1-mini';
export const DEFAULT_GATEWAY_MODEL = 'openai/gpt-4.1-mini';

export class MissingModelCredentialsError extends Error {
  constructor() {
    super(
      'No model credentials found. Set OPENAI_API_KEY to call OpenAI directly, or ' +
        'AI_GATEWAY_API_KEY to route through the Vercel AI Gateway.',
    );
    this.name = 'MissingModelCredentialsError';
  }
}

/**
 * Picks a language model from the environment.
 *
 * `OPENAI_API_KEY` talks to OpenAI directly; otherwise a bare model id string is
 * returned, which the AI SDK resolves through the Vercel AI Gateway using
 * `AI_GATEWAY_API_KEY` (or Vercel OIDC when deployed).
 *
 * Set `CHURCH_AGENT_MODEL` to override the model id for either path.
 */
export function resolveModel(env: NodeJS.ProcessEnv = process.env): LanguageModel {
  const override = env.CHURCH_AGENT_MODEL?.trim();

  if (env.OPENAI_API_KEY) {
    const openai = createOpenAI({ apiKey: env.OPENAI_API_KEY });
    return openai(override || DEFAULT_OPENAI_MODEL);
  }

  if (env.AI_GATEWAY_API_KEY || env.VERCEL_OIDC_TOKEN) {
    return (override || DEFAULT_GATEWAY_MODEL) as LanguageModel;
  }

  throw new MissingModelCredentialsError();
}
