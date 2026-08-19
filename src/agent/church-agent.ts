import { ToolLoopAgent, stepCountIs } from 'ai';
import type { LanguageModel, ModelMessage } from 'ai';

import { ChurchStore } from '../domain/church-store.js';
import { createSeedData } from '../domain/seed.js';
import { ANONYMOUS_VIEWER, type ChurchData, type Viewer } from '../domain/types.js';
import { createChurchTools, type ChurchTools } from '../tools/index.js';
import { buildInstructions } from './instructions.js';
import { resolveModel } from './model.js';

export interface ChurchAgentOptions {
  /** Data layer to read and write through. Defaults to the demo congregation. */
  store?: ChurchStore;
  /** Who the agent is acting for. Defaults to an anonymous visitor. */
  viewer?: Viewer;
  /** Language model. Defaults to whatever `resolveModel` finds in the environment. */
  model?: LanguageModel;
  /** Upper bound on LLM round trips per turn. */
  maxSteps?: number;
  /** Fixed clock, for deterministic tests. */
  now?: Date;
  temperature?: number;
}

export interface ChurchAgent {
  agent: ToolLoopAgent<never, ChurchTools>;
  store: ChurchStore;
  viewer: Viewer;
  tools: ChurchTools;
  instructions: string;
}

/**
 * Assembles the church assistant: instructions grounded in the congregation's
 * own data, the viewer-scoped tool set, and a bounded tool loop.
 */
export function createChurchAgent(options: ChurchAgentOptions = {}): ChurchAgent {
  const store = options.store ?? new ChurchStore(createSeedData(options.now));
  const viewer = options.viewer ?? ANONYMOUS_VIEWER;
  const tools = createChurchTools(store, viewer);
  const instructions = buildInstructions(store, viewer, options.now);

  const agent = new ToolLoopAgent<never, ChurchTools>({
    id: 'church-social-assistant',
    model: options.model ?? resolveModel(),
    instructions,
    tools,
    stopWhen: stepCountIs(options.maxSteps ?? 8),
    temperature: options.temperature ?? 0.3,
  });

  return { agent, store, viewer, tools, instructions };
}

/** Convenience wrapper for a single non-streaming turn. */
export async function askChurchAgent(
  messages: ModelMessage[],
  options: ChurchAgentOptions = {},
): Promise<{ text: string; messages: ModelMessage[] }> {
  const { agent } = createChurchAgent(options);
  const result = await agent.generate({ messages });
  return { text: result.text, messages: [...messages, ...result.response.messages] };
}

/** Builds a store over the demo congregation, or over data you supply. */
export function createChurchStore(data?: ChurchData, now?: Date): ChurchStore {
  return new ChurchStore(data ?? createSeedData(now));
}
