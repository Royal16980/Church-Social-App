import { describe, expect, it } from 'vitest';

import { ChurchStoreError } from '../src/domain/church-store.js';
import { ANONYMOUS_VIEWER, type Viewer } from '../src/domain/types.js';
import { NOW, testStore } from './helpers.js';

const ada: Viewer = { memberId: 'member-ada', isPastoralStaff: false };
const clara: Viewer = { memberId: 'member-clara', isPastoralStaff: true };
const daniel: Viewer = { memberId: 'member-daniel', isPastoralStaff: false };

describe('events', () => {
  it('returns upcoming events sorted by start time', () => {
    const events = testStore().listEvents({ from: NOW.toISOString() });
    const starts = events.map((event) => event.startsAt);
    expect(starts).toEqual([...starts].sort());
    expect(events.length).toBeGreaterThan(0);
  });

  it('filters by category and free text', () => {
    const store = testStore();
    expect(store.listEvents({ category: 'youth' }).map((e) => e.id)).toEqual([
      'event-youth-night',
    ]);
    expect(store.listEvents({ search: 'pantry' }).map((e) => e.id)).toEqual([
      'event-food-pantry',
    ]);
  });

  it('reports remaining seats, and unlimited capacity as undefined', () => {
    const store = testStore();
    const lunch = store.getEvent('event-newcomers-lunch')!;
    const worship = store.getEvent('event-sunday-worship')!;

    expect(store.seatsRemaining(lunch)).toBe(2);
    expect(store.seatsRemaining(worship)).toBeUndefined();
  });

  it('adds and removes an RSVP', () => {
    const store = testStore();

    expect(store.rsvp(ada, 'event-food-pantry').rsvps).toContain('member-ada');
    expect(store.cancelRsvp(ada, 'event-food-pantry').rsvps).not.toContain('member-ada');
  });

  it('rejects duplicate RSVPs', () => {
    const store = testStore();
    store.rsvp(ada, 'event-food-pantry');

    expect(() => store.rsvp(ada, 'event-food-pantry')).toThrowError(
      expect.objectContaining({ code: 'conflict' }),
    );
  });

  it('rejects an RSVP once the event is full', () => {
    const store = testStore();
    // Seeded with 2 of 4 seats taken; these two fill it.
    store.rsvp(clara, 'event-newcomers-lunch');
    store.rsvp({ memberId: 'member-ben', isPastoralStaff: false }, 'event-newcomers-lunch');

    expect(() =>
      store.rsvp({ memberId: 'member-esther', isPastoralStaff: false }, 'event-newcomers-lunch'),
    ).toThrowError(/is full/);
  });

  it('requires a signed-in member to RSVP', () => {
    expect(() => testStore().rsvp(ANONYMOUS_VIEWER, 'event-food-pantry')).toThrowError(
      expect.objectContaining({ code: 'unauthenticated' }),
    );
  });

  it('reports an unknown event rather than failing silently', () => {
    expect(() => testStore().rsvp(ada, 'event-nope')).toThrowError(ChurchStoreError);
  });
});

describe('prayer request visibility', () => {
  it('shows visitors only public requests', () => {
    const visible = testStore().listPrayerRequests(ANONYMOUS_VIEWER, { limit: 25 });
    expect(visible.map((r) => r.visibility)).toEqual(['public']);
  });

  it('shows signed-in members public and members-only requests', () => {
    const visible = testStore().listPrayerRequests(daniel, { limit: 25 });
    expect(new Set(visible.map((r) => r.visibility))).toEqual(
      new Set(['public', 'members-only']),
    );
  });

  it('shows pastoral requests to the care team', () => {
    const visible = testStore().listPrayerRequests(clara, { limit: 25 });
    expect(visible.map((r) => r.id)).toContain('prayer-seed-3');
  });

  it('shows a pastoral request to its own author', () => {
    const visible = testStore().listPrayerRequests(ada, { limit: 25 });
    expect(visible.map((r) => r.id)).toContain('prayer-seed-3');
  });

  it('hides answered requests unless asked for', () => {
    const store = testStore();
    expect(store.listPrayerRequests(ada, { limit: 25 }).map((r) => r.id)).not.toContain(
      'prayer-seed-4',
    );
    expect(
      store
        .listPrayerRequests(ada, { includeAnswered: true, limit: 25 })
        .map((r) => r.id),
    ).toContain('prayer-seed-4');
  });

  it('returns newest requests first', () => {
    const created = testStore()
      .listPrayerRequests(clara, { includeAnswered: true, limit: 25 })
      .map((r) => r.createdAt);
    expect(created).toEqual([...created].sort().reverse());
  });
});

describe('submitting prayer requests', () => {
  it('attributes a signed-in member', () => {
    const request = testStore().addPrayerRequest(
      ada,
      { body: 'Travelling next week.', visibility: 'members-only' },
      NOW,
    );

    expect(request.authorId).toBe('member-ada');
    expect(request.authorDisplayName).toBe('Ada Mensah');
  });

  it('drops attribution when anonymous', () => {
    const request = testStore().addPrayerRequest(
      ada,
      { body: 'A private matter.', visibility: 'public', anonymous: true },
      NOW,
    );

    expect(request.authorId).toBeUndefined();
    expect(request.authorDisplayName).toBe('Anonymous');
  });

  it('rejects an empty body', () => {
    expect(() =>
      testStore().addPrayerRequest(ada, { body: '   ', visibility: 'public' }, NOW),
    ).toThrowError(expect.objectContaining({ code: 'invalid' }));
  });

  it('will not let a member commit to pray for a request they cannot see', () => {
    expect(() => testStore().commitToPray(daniel, 'prayer-seed-3')).toThrowError(
      expect.objectContaining({ code: 'not-found' }),
    );
  });

  it('is idempotent when committing to pray twice', () => {
    const store = testStore();
    store.commitToPray(daniel, 'prayer-seed-1');
    const request = store.commitToPray(daniel, 'prayer-seed-1');

    expect(request.prayingMemberIds.filter((id) => id === 'member-daniel')).toHaveLength(1);
  });
});

describe('ministries', () => {
  it('lists only teams open to volunteers when asked', () => {
    const open = testStore().listMinistries({ openToVolunteers: true });
    expect(open.map((m) => m.id)).not.toContain('ministry-care');
  });

  it('adds the member to the ministry roster', () => {
    const store = testStore();
    store.joinMinistry(daniel, 'ministry-outreach');

    expect(store.getMember('member-daniel')?.ministryIds).toContain('ministry-outreach');
  });

  it('refuses ministries that are closed to volunteers', () => {
    expect(() => testStore().joinMinistry(daniel, 'ministry-care')).toThrowError(
      expect.objectContaining({ code: 'forbidden' }),
    );
  });
});

describe('store isolation', () => {
  it('does not let callers mutate stored records through returned objects', () => {
    const store = testStore();
    const event = store.getEvent('event-youth-night')!;
    event.rsvps.push('member-ada');
    event.title = 'Hijacked';

    const fresh = store.getEvent('event-youth-night')!;
    expect(fresh.rsvps).not.toContain('member-ada');
    expect(fresh.title).toBe('Youth Night: Games and Testimony');
  });
});

describe('announcements and giving', () => {
  it('puts pinned announcements first', () => {
    const announcements = testStore().listAnnouncements();
    expect(announcements[0]?.pinned).toBe(true);
  });

  it('exposes fund totals', () => {
    const funds = testStore().listGivingFunds();
    expect(funds.map((f) => f.id)).toContain('fund-benevolence');
  });
});
