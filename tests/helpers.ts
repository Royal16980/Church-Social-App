import type { InferToolInput, InferToolOutput, Tool } from 'ai';

import { ChurchStore } from '../src/domain/church-store.js';
import { createSeedData } from '../src/domain/seed.js';

/** Fixed clock so seeded relative dates are stable across runs. */
export const NOW = new Date('2026-03-01T12:00:00.000Z');

export function testStore(now: Date = NOW): ChurchStore {
  return new ChurchStore(createSeedData(now));
}

/** Invokes a tool's `execute` the way the SDK would, minus the model. */
export async function runTool<TOOL extends Tool>(
  tool: TOOL,
  input: InferToolInput<TOOL>,
): Promise<InferToolOutput<TOOL>> {
  if (typeof tool.execute !== 'function') {
    throw new Error('Tool has no execute function.');
  }
  return (await tool.execute(input, {
    toolCallId: 'test-call',
    messages: [],
    context: undefined,
  })) as InferToolOutput<TOOL>;
}
