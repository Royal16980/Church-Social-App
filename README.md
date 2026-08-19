# Church-Social-App

An AI assistant for a church congregation. Members can ask it about the calendar,
the prayer wall, serving teams and giving, and it can act on their behalf — RSVP to
an event, sign up to serve, post a prayer request.

The agent has no knowledge of the church baked into its weights. Everything it says
comes from a tool call against the church's own data, and every tool is scoped to the
person asking.

## Quick start

```bash
npm install
cp .env.example .env   # add OPENAI_API_KEY or AI_GATEWAY_API_KEY
npm run agent
```

`npm run agent` opens an interactive chat against a demo congregation, Grace Community
Church. Sign in as one of the seeded members to unlock the actions:

```bash
npm run agent                             # anonymous visitor: read-only
npm run agent -- --member member-ada      # a member of the worship team
npm run agent -- --member member-clara --pastoral   # pastoral care team
```

Other scripts:

```bash
npm test         # vitest, no API key needed (the model is mocked)
npm run typecheck
```

## What the agent can do

| Tool | Purpose |
| --- | --- |
| `findEvents` | Search the calendar by category, ministry, text or date range |
| `rsvpToEvent` / `cancelRsvp` | Take or release a seat, respecting capacity |
| `readPrayerWall` | List prayer requests the member is allowed to see |
| `submitPrayerRequest` | Post a request, optionally anonymously |
| `commitToPray` | Record that the member is praying for a request |
| `listMinistries` / `joinMinistry` | Browse serving teams and volunteer |
| `readAnnouncements` | Church-wide notices, pinned first |
| `getGivingInfo` | Funds and campaign progress |
| `getChurchInfo` | Service times, address, contact details |

## How it is put together

```
src/
  domain/     types, the church data store, and demo seed data
  tools/      the tools the model can call, grouped by area
  agent/      instructions, model selection, and the tool loop
  cli.ts      interactive chat
```

Three ideas hold the design together.

**Authorization lives in the data layer, not the prompt.** `ChurchStore` decides who
can see a pastoral prayer request and who can cancel an RSVP. The tools are thin
wrappers over it, so no amount of prompt injection gets the model to read something
the signed-in member could not read for themselves.

**The viewer is a closure, not an argument.** `createChurchTools(store, viewer)` binds
the current member when the tool set is built. There is no `memberId` parameter for the
model to fill in with somebody else's id.

**Refusals are data, not exceptions.** A full event or a closed ministry comes back as
`{ ok: false, code, error }`. The model reads that, explains it, and offers an
alternative, instead of the run blowing up mid-turn.

Prayer requests carry an explicit `visibility` of `public`, `members-only` or
`pastoral`, and the instructions tell the agent to hand crisis conversations to a human
rather than counsel anyone itself.

## Using it from your own code

```ts
import { createChurchAgent } from './src/index.js';

const { agent } = createChurchAgent({
  viewer: { memberId: 'member-ada', isPastoralStaff: false },
});

const result = await agent.generate({
  prompt: 'What is on this weekend, and can you put me down for the food pantry?',
});

console.log(result.text);
```

Pass your own `store` to run against real data:

```ts
import { ChurchStore, createChurchAgent } from './src/index.js';

const store = new ChurchStore(await loadChurchDataFromDatabase());
const { agent } = createChurchAgent({ store, viewer });
```

`ChurchStore` is in-memory and its writes are not persisted, which is what makes the
demo and the tests self-contained. Swapping it for a database-backed implementation of
the same methods is the main thing standing between this and production.

## Configuration

| Variable | Effect |
| --- | --- |
| `OPENAI_API_KEY` | Call OpenAI directly (default model `gpt-4.1-mini`) |
| `AI_GATEWAY_API_KEY` | Route through the Vercel AI Gateway (default `openai/gpt-4.1-mini`) |
| `CHURCH_AGENT_MODEL` | Override the model id for either path |

Built on the [AI SDK](https://ai-sdk.dev) `ToolLoopAgent`, with the loop capped at eight
steps per turn.
