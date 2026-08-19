import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

import type { ModelMessage } from 'ai';

import { createChurchAgent } from './agent/church-agent.js';
import { MissingModelCredentialsError } from './agent/model.js';
import type { Viewer } from './domain/types.js';

/**
 * Interactive chat with the church assistant.
 *
 *   npm run agent                       # as an anonymous visitor
 *   npm run agent -- --member member-ada
 *   npm run agent -- --member member-clara --pastoral
 */
async function main(): Promise<void> {
  const viewer = parseViewer(process.argv.slice(2));

  let session;
  try {
    session = createChurchAgent({ viewer });
  } catch (error) {
    if (error instanceof MissingModelCredentialsError) {
      console.error(`\n${error.message}\n`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }

  const { agent, store } = session;
  const who = viewer.memberId
    ? (store.getMember(viewer.memberId)?.name ?? viewer.memberId)
    : 'a visitor (not signed in)';

  console.log(`\n${store.profile.name} assistant`);
  console.log(`Signed in as: ${who}${viewer.isPastoralStaff ? ' [pastoral care]' : ''}`);
  console.log('Ask about events, prayer, serving or giving. Ctrl+C or "exit" to quit.\n');

  const rl = createInterface({ input: stdin, output: stdout });
  const messages: ModelMessage[] = [];

  try {
    for (;;) {
      const input = (await rl.question('you › ')).trim();
      if (input === '') continue;
      if (input === 'exit' || input === 'quit') break;

      messages.push({ role: 'user', content: input });

      stdout.write('\nassistant › ');
      const result = await agent.stream({ messages });

      for await (const chunk of result.textStream) {
        stdout.write(chunk);
      }
      stdout.write('\n\n');

      messages.push(...(await result.response).messages);
    }
  } finally {
    rl.close();
  }
}

function parseViewer(argv: string[]): Viewer {
  const memberIndex = argv.indexOf('--member');
  const memberId =
    memberIndex !== -1 && memberIndex + 1 < argv.length ? argv[memberIndex + 1] : undefined;

  return {
    isPastoralStaff: argv.includes('--pastoral'),
    ...(memberId ? { memberId } : {}),
  };
}

await main();
