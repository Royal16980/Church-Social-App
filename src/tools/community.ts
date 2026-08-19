import { tool } from 'ai';
import { z } from 'zod';

import type { ChurchStore } from '../domain/church-store.js';
import type { Viewer } from '../domain/types.js';
import { attempt, formatMoney } from './shared.js';

/**
 * Tools covering the rest of congregational life: ministries and serving,
 * announcements, giving, and the church's own profile.
 */
export function createCommunityTools(store: ChurchStore, viewer: Viewer) {
  return {
    listMinistries: tool({
      description:
        'List the ministries and serving teams at the church, optionally only the ones ' +
        'currently looking for volunteers.',
      inputSchema: z.object({
        openToVolunteersOnly: z.boolean().default(false),
      }),
      execute: async ({ openToVolunteersOnly }) => {
        const ministries = store.listMinistries(
          openToVolunteersOnly ? { openToVolunteers: true } : {},
        );
        return {
          ministries: ministries.map((ministry) => ({
            id: ministry.id,
            name: ministry.name,
            description: ministry.description,
            leader: store.getMember(ministry.leaderId)?.name ?? 'Unassigned',
            meetsOn: ministry.meetsOn,
            openToVolunteers: ministry.openToVolunteers,
            viewerIsMember: viewer.memberId
              ? (store.getMember(viewer.memberId)?.ministryIds.includes(ministry.id) ?? false)
              : false,
          })),
        };
      },
    }),

    joinMinistry: tool({
      description:
        'Sign the member up to serve with a ministry. Only call this once the member has said ' +
        'yes to a specific team.',
      inputSchema: z.object({
        ministryId: z.string().describe('The id returned by listMinistries.'),
      }),
      execute: async ({ ministryId }) =>
        attempt(() => {
          const ministry = store.joinMinistry(viewer, ministryId);
          return {
            ministry: { id: ministry.id, name: ministry.name, meetsOn: ministry.meetsOn },
          };
        }),
    }),

    readAnnouncements: tool({
      description:
        'Read church-wide announcements, pinned ones first. Use this for questions about ' +
        'notices, closures, drives and general news.',
      inputSchema: z.object({
        limit: z.number().int().min(1).max(20).default(5),
      }),
      execute: async ({ limit }) => ({
        announcements: store.listAnnouncements(limit).map((announcement) => ({
          title: announcement.title,
          body: announcement.body,
          postedAt: announcement.postedAt,
          pinned: announcement.pinned,
        })),
      }),
    }),

    getGivingInfo: tool({
      description:
        'Look up the giving funds and how each campaign is tracking against its goal. ' +
        'Use this for questions about donating, tithing or campaign progress.',
      inputSchema: z.object({}),
      execute: async () => ({
        funds: store.listGivingFunds().map((fund) => ({
          id: fund.id,
          name: fund.name,
          description: fund.description,
          raised: formatMoney(fund.raisedCents),
          ...(fund.goalCents === undefined
            ? {}
            : {
                goal: formatMoney(fund.goalCents),
                percentOfGoal: Math.round((fund.raisedCents / fund.goalCents) * 100),
                goalMet: fund.raisedCents >= fund.goalCents,
              }),
        })),
      }),
    }),

    getChurchInfo: tool({
      description:
        'Look up service times, address, contact details and a short description of the church. ' +
        'Use this for practical "when/where/who are you" questions.',
      inputSchema: z.object({}),
      execute: async () => {
        const profile = store.profile;
        return {
          name: profile.name,
          about: profile.about,
          address: profile.address,
          timezone: profile.timezone,
          contactEmail: profile.contactEmail,
          serviceTimes: profile.serviceTimes,
        };
      },
    }),
  };
}
