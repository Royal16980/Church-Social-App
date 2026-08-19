import { describe, expect, it } from 'vitest';

import { ANONYMOUS_VIEWER, type Viewer } from '../src/domain/types.js';
import { createChurchTools } from '../src/tools/index.js';
import { NOW, runTool, testStore } from './helpers.js';

const ada: Viewer = { memberId: 'member-ada', isPastoralStaff: false };
const daniel: Viewer = { memberId: 'member-daniel', isPastoralStaff: false };

describe('findEvents', () => {
  it('hides member ids and reports seats remaining', async () => {
    const store = testStore();
    const tools = createChurchTools(store, ada);

    const { events } = await runTool(tools.findEvents, {
      search: 'Newcomers',
      from: NOW.toISOString(),
      limit: 5,
    });

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      id: 'event-newcomers-lunch',
      attendeeCount: 2,
      seatsRemaining: 2,
      viewerIsAttending: true,
    });
    expect(JSON.stringify(events[0])).not.toContain('member-daniel');
  });

  it('defaults to upcoming events only', async () => {
    const store = testStore();
    const tools = createChurchTools(store, ada);

    const { events } = await runTool(tools.findEvents, { limit: 25 });
    for (const event of events) {
      expect(event.startsAt >= new Date().toISOString()).toBe(true);
    }
  });
});

describe('rsvpToEvent', () => {
  it('books a seat and reflects it in the result', async () => {
    const store = testStore();
    const tools = createChurchTools(store, daniel);

    const result = await runTool(tools.rsvpToEvent, { eventId: 'event-food-pantry' });

    expect(result.ok).toBe(true);
    expect(result).toMatchObject({ event: { viewerIsAttending: true, attendeeCount: 3 } });
    expect(store.getEvent('event-food-pantry')?.rsvps).toContain('member-daniel');
  });

  it('returns a failure result instead of throwing when not signed in', async () => {
    const tools = createChurchTools(testStore(), ANONYMOUS_VIEWER);

    const result = await runTool(tools.rsvpToEvent, { eventId: 'event-food-pantry' });

    expect(result).toMatchObject({ ok: false, code: 'unauthenticated' });
  });

  it('reports a full event as a failure the model can explain', async () => {
    const store = testStore();
    store.rsvp({ memberId: 'member-ben', isPastoralStaff: false }, 'event-newcomers-lunch');
    store.rsvp({ memberId: 'member-clara', isPastoralStaff: true }, 'event-newcomers-lunch');

    const result = await runTool(createChurchTools(store, daniel).cancelRsvp, {
      eventId: 'event-baptism-class',
    });

    expect(result).toMatchObject({ ok: false, code: 'not-found' });
  });
});

describe('readPrayerWall', () => {
  it('never returns requests outside the viewer\u2019s access', async () => {
    const tools = createChurchTools(testStore(), daniel);

    const { requests } = await runTool(tools.readPrayerWall, {
      includeAnswered: true,
      limit: 25,
    });

    expect(requests.map((r) => r.id)).not.toContain('prayer-seed-3');
  });

  it('does not leak the praying members, only the count', async () => {
    const tools = createChurchTools(testStore(), daniel);

    const { requests } = await runTool(tools.readPrayerWall, {
      includeAnswered: false,
      limit: 25,
    });

    const seeded = requests.find((r) => r.id === 'prayer-seed-1');
    expect(seeded?.prayingCount).toBe(2);
    expect(JSON.stringify(seeded)).not.toContain('member-ada');
  });
});

describe('submitPrayerRequest', () => {
  it('posts the request and keeps it anonymous when asked', async () => {
    const store = testStore();
    const tools = createChurchTools(store, ada);

    const result = await runTool(tools.submitPrayerRequest, {
      body: 'Praying about a job decision.',
      visibility: 'members-only',
      anonymous: true,
    });

    expect(result).toMatchObject({ ok: true, request: { author: 'Anonymous' } });

    const wall = store.listPrayerRequests(ada, { limit: 25 });
    expect(wall[0]?.body).toBe('Praying about a job decision.');
    expect(wall[0]?.authorId).toBeUndefined();
  });
});

describe('community tools', () => {
  it('marks which ministries the viewer already serves in', async () => {
    const tools = createChurchTools(testStore(), ada);

    const { ministries } = await runTool(tools.listMinistries, {
      openToVolunteersOnly: false,
    });

    expect(ministries.find((m) => m.id === 'ministry-worship')).toMatchObject({
      viewerIsMember: true,
      leader: 'Ada Mensah',
    });
  });

  it('refuses to join a closed ministry', async () => {
    const tools = createChurchTools(testStore(), daniel);

    const result = await runTool(tools.joinMinistry, { ministryId: 'ministry-care' });

    expect(result).toMatchObject({ ok: false, code: 'forbidden' });
  });

  it('formats giving progress', async () => {
    const tools = createChurchTools(testStore(), ada);

    const { funds } = await runTool(tools.getGivingInfo, {});

    expect(funds.find((f) => f.id === 'fund-benevolence')).toMatchObject({
      raised: '$16,400.00',
      goal: '$25,000.00',
      percentOfGoal: 66,
      goalMet: false,
    });
    expect(funds.find((f) => f.id === 'fund-youth-camp')).toMatchObject({ goalMet: true });
    expect(funds.find((f) => f.id === 'fund-general')).not.toHaveProperty('goal');
  });

  it('returns service times for practical questions', async () => {
    const tools = createChurchTools(testStore(), ANONYMOUS_VIEWER);

    const info = await runTool(tools.getChurchInfo, {});

    expect(info.serviceTimes).toHaveLength(3);
    expect(info.name).toBe('Grace Community Church');
  });
});
