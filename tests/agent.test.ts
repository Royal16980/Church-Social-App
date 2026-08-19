import { MockLanguageModelV4 } from 'ai/test';
import type { LanguageModelV4CallOptions, LanguageModelV4GenerateResult } from '@ai-sdk/provider';
import { describe, expect, it } from 'vitest';

import { createChurchAgent } from '../src/agent/church-agent.js';
import { MissingModelCredentialsError, resolveModel } from '../src/agent/model.js';
import { ANONYMOUS_VIEWER, type Viewer } from '../src/domain/types.js';
import { NOW, testStore } from './helpers.js';

const ada: Viewer = { memberId: 'member-ada', isPastoralStaff: false };

const NO_USAGE = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 },
};

function textResult(text: string): LanguageModelV4GenerateResult {
  return {
    content: [{ type: 'text', text }],
    finishReason: { unified: 'stop', raw: 'stop' },
    usage: NO_USAGE,
    warnings: [],
  };
}

function toolCallResult(
  toolName: string,
  input: unknown,
): LanguageModelV4GenerateResult {
  return {
    content: [
      {
        type: 'tool-call',
        toolCallId: `call-${toolName}`,
        toolName,
        input: JSON.stringify(input),
      },
    ],
    finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
    usage: NO_USAGE,
    warnings: [],
  };
}

describe('createChurchAgent', () => {
  it('grounds its instructions in the congregation and the signed-in member', () => {
    const { instructions } = createChurchAgent({
      store: testStore(),
      viewer: ada,
      model: new MockLanguageModelV4(),
      now: NOW,
    });

    expect(instructions).toContain('Grace Community Church');
    expect(instructions).toContain('Ada Mensah');
    expect(instructions).toContain(NOW.toISOString());
  });

  it('tells an anonymous visitor what they cannot do', () => {
    const { instructions } = createChurchAgent({
      store: testStore(),
      viewer: ANONYMOUS_VIEWER,
      model: new MockLanguageModelV4(),
      now: NOW,
    });

    expect(instructions).toContain('not signed in');
  });

  it('exposes the whole church tool set to the model', () => {
    const { agent } = createChurchAgent({
      store: testStore(),
      viewer: ada,
      model: new MockLanguageModelV4(),
      now: NOW,
    });

    expect(Object.keys(agent.tools).sort()).toEqual([
      'cancelRsvp',
      'commitToPray',
      'findEvents',
      'getChurchInfo',
      'getGivingInfo',
      'joinMinistry',
      'listMinistries',
      'readAnnouncements',
      'readPrayerWall',
      'rsvpToEvent',
      'submitPrayerRequest',
    ]);
  });

  it('runs a tool and feeds the result back for a final answer', async () => {
    const store = testStore();
    const calls: LanguageModelV4CallOptions[] = [];

    const model = new MockLanguageModelV4({
      doGenerate: async (options) => {
        calls.push(options);
        return calls.length === 1
          ? toolCallResult('rsvpToEvent', { eventId: 'event-food-pantry' })
          : textResult('You are on the list for the food pantry.');
      },
    });

    const { agent } = createChurchAgent({ store, viewer: ada, model, now: NOW });
    const result = await agent.generate({
      prompt: 'Sign me up for the food pantry, please.',
    });

    expect(calls).toHaveLength(2);
    expect(result.text).toBe('You are on the list for the food pantry.');
    expect(store.getEvent('event-food-pantry')?.rsvps).toContain('member-ada');
  });

  it('surfaces a denied action to the model rather than throwing', async () => {
    const model = new MockLanguageModelV4({
      doGenerate: async () =>
        toolCallResult('joinMinistry', { ministryId: 'ministry-care' }),
    });

    const { agent } = createChurchAgent({
      store: testStore(),
      viewer: ada,
      model,
      maxSteps: 2,
      now: NOW,
    });

    const result = await agent.generate({ prompt: 'Add me to pastoral care.' });
    const output = result.steps.flatMap((step) => step.toolResults);

    expect(output[0]?.output).toMatchObject({ ok: false, code: 'forbidden' });
  });

  it('stops after the configured number of steps', async () => {
    let callCount = 0;
    const model = new MockLanguageModelV4({
      doGenerate: async () => {
        callCount += 1;
        return toolCallResult('readAnnouncements', { limit: 1 });
      },
    });

    const { agent } = createChurchAgent({
      store: testStore(),
      viewer: ada,
      model,
      maxSteps: 3,
      now: NOW,
    });

    await agent.generate({ prompt: 'Keep going.' });

    expect(callCount).toBe(3);
  });
});

describe('resolveModel', () => {
  it('uses the gateway model id when only a gateway key is present', () => {
    expect(resolveModel({ AI_GATEWAY_API_KEY: 'test' })).toBe('openai/gpt-4.1-mini');
  });

  it('honours a model override', () => {
    expect(
      resolveModel({ AI_GATEWAY_API_KEY: 'test', CHURCH_AGENT_MODEL: 'anthropic/claude-sonnet-4' }),
    ).toBe('anthropic/claude-sonnet-4');
  });

  it('builds a provider model when an OpenAI key is present', () => {
    const model = resolveModel({ OPENAI_API_KEY: 'test' });
    expect(typeof model).not.toBe('string');
  });

  it('explains what to configure when nothing is set', () => {
    expect(() => resolveModel({})).toThrowError(MissingModelCredentialsError);
  });
});
