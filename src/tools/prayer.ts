import { tool } from 'ai';
import { z } from 'zod';

import type { ChurchStore } from '../domain/church-store.js';
import type { PrayerRequest, Viewer } from '../domain/types.js';
import { attempt } from './shared.js';

function summarize(viewer: Viewer, request: PrayerRequest) {
  return {
    id: request.id,
    author: request.authorDisplayName,
    body: request.body,
    visibility: request.visibility,
    createdAt: request.createdAt,
    prayingCount: request.prayingMemberIds.length,
    viewerIsPraying: viewer.memberId
      ? request.prayingMemberIds.includes(viewer.memberId)
      : false,
    answered: request.answeredAt !== undefined,
    ...(request.answerNote ? { answerNote: request.answerNote } : {}),
  };
}

export function createPrayerTools(store: ChurchStore, viewer: Viewer) {
  return {
    readPrayerWall: tool({
      description:
        'List prayer requests the current member is allowed to see, newest first. ' +
        'Requests the member has no access to are never returned.',
      inputSchema: z.object({
        includeAnswered: z
          .boolean()
          .default(false)
          .describe('Include requests already marked as answered.'),
        limit: z.number().int().min(1).max(25).default(5),
      }),
      execute: async ({ includeAnswered, limit }) => {
        const requests = store.listPrayerRequests(viewer, { includeAnswered, limit });
        return { requests: requests.map((request) => summarize(viewer, request)) };
      },
    }),

    submitPrayerRequest: tool({
      description:
        'Post a prayer request on behalf of the member. Always confirm the wording and the ' +
        'visibility with the member before calling this, because prayer requests are personal ' +
        'and cannot be edited afterwards.',
      inputSchema: z.object({
        body: z
          .string()
          .min(1)
          .max(1000)
          .describe("The request in the member's own words, lightly tidied at most."),
        visibility: z
          .enum(['public', 'members-only', 'pastoral'])
          .describe(
            'public: the congregation prayer wall. members-only: signed-in members. ' +
              'pastoral: the pastoral care team only. Default to members-only when unsure.',
          ),
        anonymous: z
          .boolean()
          .default(false)
          .describe("Hide the member's name from the request."),
      }),
      execute: async ({ body, visibility, anonymous }) =>
        attempt(() => {
          const request = store.addPrayerRequest(viewer, { body, visibility, anonymous });
          return { request: summarize(viewer, request) };
        }),
    }),

    commitToPray: tool({
      description:
        'Record that the signed-in member is praying for a specific request, which increments ' +
        'the praying count shown to the author.',
      inputSchema: z.object({
        prayerRequestId: z.string().describe('The id returned by readPrayerWall.'),
      }),
      execute: async ({ prayerRequestId }) =>
        attempt(() => {
          const request = store.commitToPray(viewer, prayerRequestId);
          return { request: summarize(viewer, request) };
        }),
    }),
  };
}
