import { tool } from 'ai';
import { z } from 'zod';

import type { ChurchStore } from '../domain/church-store.js';
import type { ChurchEvent, Viewer } from '../domain/types.js';
import { attempt } from './shared.js';

const eventCategory = z.enum([
  'worship',
  'small-group',
  'youth',
  'outreach',
  'prayer',
  'social',
  'class',
]);

/** Trimmed event shape sent to the model: enough to answer, no member ids. */
function summarize(store: ChurchStore, viewer: Viewer, event: ChurchEvent) {
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    category: event.category,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    location: event.location,
    openToVisitors: event.openToVisitors,
    attendeeCount: event.rsvps.length,
    seatsRemaining: store.seatsRemaining(event),
    viewerIsAttending: viewer.memberId ? event.rsvps.includes(viewer.memberId) : false,
  };
}

export function createEventTools(store: ChurchStore, viewer: Viewer) {
  return {
    findEvents: tool({
      description:
        'Search the church calendar. Use this for any question about what is happening, ' +
        'when a gathering is, or whether there is space left. Returns events sorted by start time.',
      inputSchema: z.object({
        category: eventCategory.optional().describe('Restrict to a single kind of event.'),
        ministryId: z.string().optional().describe('Restrict to events run by one ministry.'),
        search: z
          .string()
          .optional()
          .describe('Free-text match against title, description and location.'),
        from: z
          .string()
          .optional()
          .describe('ISO-8601 timestamp; only events starting at or after this moment.'),
        to: z
          .string()
          .optional()
          .describe('ISO-8601 timestamp; only events starting at or before this moment.'),
        limit: z.number().int().min(1).max(25).default(5),
      }),
      execute: async ({ category, ministryId, search, from, to, limit }) => {
        const events = store.listEvents({
          ...(category ? { category } : {}),
          ...(ministryId ? { ministryId } : {}),
          ...(search ? { search } : {}),
          from: from ?? new Date().toISOString(),
          ...(to ? { to } : {}),
          limit,
        });
        return { events: events.map((event) => summarize(store, viewer, event)) };
      },
    }),

    rsvpToEvent: tool({
      description:
        'Reserve the signed-in member a place at an event. Only call this after the member ' +
        'has clearly asked to attend a specific event.',
      inputSchema: z.object({
        eventId: z.string().describe('The id returned by findEvents.'),
      }),
      execute: async ({ eventId }) =>
        attempt(() => {
          const event = store.rsvp(viewer, eventId);
          return { event: summarize(store, viewer, event) };
        }),
    }),

    cancelRsvp: tool({
      description: "Release the signed-in member's place at an event they had reserved.",
      inputSchema: z.object({
        eventId: z.string().describe('The id returned by findEvents.'),
      }),
      execute: async ({ eventId }) =>
        attempt(() => {
          const event = store.cancelRsvp(viewer, eventId);
          return { event: summarize(store, viewer, event) };
        }),
    }),
  };
}
