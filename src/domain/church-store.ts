import type {
  Announcement,
  ChurchData,
  ChurchEvent,
  ChurchProfile,
  EventCategory,
  GivingFund,
  Member,
  MemberId,
  Ministry,
  PrayerRequest,
  PrayerVisibility,
  Viewer,
} from './types.js';

export interface EventQuery {
  category?: EventCategory;
  ministryId?: string;
  /** Only events starting at or after this ISO timestamp. */
  from?: string;
  /** Only events starting at or before this ISO timestamp. */
  to?: string;
  /** Case-insensitive match against title, description and location. */
  search?: string;
  limit?: number;
}

export interface NewPrayerRequest {
  body: string;
  visibility: PrayerVisibility;
  /** When true the author is not attributed, even for a signed-in member. */
  anonymous?: boolean;
}

export class ChurchStoreError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'not-found'
      | 'forbidden'
      | 'conflict'
      | 'unauthenticated'
      | 'invalid',
  ) {
    super(message);
    this.name = 'ChurchStoreError';
  }
}

/**
 * In-memory implementation of the church data layer.
 *
 * It deliberately owns all authorization decisions: the agent tools are thin
 * wrappers over these methods, so a prompt injection cannot talk the model
 * into reading a pastoral prayer request or cancelling someone else's RSVP.
 */
export class ChurchStore {
  private readonly data: ChurchData;

  constructor(data: ChurchData) {
    this.data = structuredClone(data);
  }

  get profile(): ChurchProfile {
    return structuredClone(this.data.profile);
  }

  /** Snapshot of the full dataset, useful for tests and persistence. */
  snapshot(): ChurchData {
    return structuredClone(this.data);
  }

  // ---------------------------------------------------------------- members

  getMember(id: MemberId): Member | undefined {
    const member = this.data.members.find((m) => m.id === id);
    return member ? structuredClone(member) : undefined;
  }

  findMembersByName(name: string): Member[] {
    const needle = name.trim().toLowerCase();
    if (needle === '') return [];
    return this.data.members
      .filter((m) => m.name.toLowerCase().includes(needle))
      .map((m) => structuredClone(m));
  }

  // ----------------------------------------------------------------- events

  listEvents(query: EventQuery = {}): ChurchEvent[] {
    const search = query.search?.trim().toLowerCase();

    const matches = this.data.events.filter((event) => {
      if (query.category && event.category !== query.category) return false;
      if (query.ministryId && event.ministryId !== query.ministryId) return false;
      if (query.from && event.startsAt < query.from) return false;
      if (query.to && event.startsAt > query.to) return false;
      if (search) {
        const haystack =
          `${event.title} ${event.description} ${event.location}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    matches.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const limited = query.limit === undefined ? matches : matches.slice(0, query.limit);
    return limited.map((event) => structuredClone(event));
  }

  getEvent(id: string): ChurchEvent | undefined {
    const event = this.data.events.find((e) => e.id === id);
    return event ? structuredClone(event) : undefined;
  }

  seatsRemaining(event: ChurchEvent): number | undefined {
    if (event.capacity === undefined) return undefined;
    return Math.max(0, event.capacity - event.rsvps.length);
  }

  rsvp(viewer: Viewer, eventId: string): ChurchEvent {
    const memberId = requireMember(viewer, 'RSVP to an event');
    const event = this.mutableEvent(eventId);

    if (event.rsvps.includes(memberId)) {
      throw new ChurchStoreError(`Already RSVPed to "${event.title}".`, 'conflict');
    }
    if (event.capacity !== undefined && event.rsvps.length >= event.capacity) {
      throw new ChurchStoreError(`"${event.title}" is full.`, 'conflict');
    }

    event.rsvps.push(memberId);
    return structuredClone(event);
  }

  cancelRsvp(viewer: Viewer, eventId: string): ChurchEvent {
    const memberId = requireMember(viewer, 'cancel an RSVP');
    const event = this.mutableEvent(eventId);

    const index = event.rsvps.indexOf(memberId);
    if (index === -1) {
      throw new ChurchStoreError(`No RSVP found for "${event.title}".`, 'not-found');
    }

    event.rsvps.splice(index, 1);
    return structuredClone(event);
  }

  // --------------------------------------------------------------- ministry

  listMinistries(options: { openToVolunteers?: boolean } = {}): Ministry[] {
    return this.data.ministries
      .filter(
        (m) =>
          options.openToVolunteers === undefined ||
          m.openToVolunteers === options.openToVolunteers,
      )
      .map((m) => structuredClone(m));
  }

  getMinistry(id: string): Ministry | undefined {
    const ministry = this.data.ministries.find((m) => m.id === id);
    return ministry ? structuredClone(ministry) : undefined;
  }

  joinMinistry(viewer: Viewer, ministryId: string): Ministry {
    const memberId = requireMember(viewer, 'join a ministry');
    const ministry = this.data.ministries.find((m) => m.id === ministryId);
    if (!ministry) {
      throw new ChurchStoreError(`Unknown ministry "${ministryId}".`, 'not-found');
    }
    if (!ministry.openToVolunteers) {
      throw new ChurchStoreError(
        `"${ministry.name}" is not accepting new volunteers right now.`,
        'forbidden',
      );
    }

    const member = this.data.members.find((m) => m.id === memberId);
    if (!member) {
      throw new ChurchStoreError(`Unknown member "${memberId}".`, 'not-found');
    }
    if (!member.ministryIds.includes(ministryId)) {
      member.ministryIds.push(ministryId);
    }

    return structuredClone(ministry);
  }

  // ---------------------------------------------------------------- prayers

  /** Prayer requests the viewer is allowed to see, newest first. */
  listPrayerRequests(
    viewer: Viewer,
    options: { includeAnswered?: boolean; limit?: number } = {},
  ): PrayerRequest[] {
    const includeAnswered = options.includeAnswered ?? false;

    const visible = this.data.prayerRequests.filter((request) => {
      if (!includeAnswered && request.answeredAt !== undefined) return false;
      return canViewPrayerRequest(viewer, request);
    });

    visible.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const limited = options.limit === undefined ? visible : visible.slice(0, options.limit);
    return limited.map((request) => structuredClone(request));
  }

  addPrayerRequest(
    viewer: Viewer,
    input: NewPrayerRequest,
    now: Date = new Date(),
  ): PrayerRequest {
    const body = input.body.trim();
    if (body === '') {
      throw new ChurchStoreError('A prayer request needs a body.', 'invalid');
    }

    const anonymous = input.anonymous ?? viewer.memberId === undefined;
    const author = viewer.memberId ? this.data.members.find((m) => m.id === viewer.memberId) : undefined;

    const request: PrayerRequest = {
      id: `prayer-${this.data.prayerRequests.length + 1}-${now.getTime().toString(36)}`,
      authorDisplayName: anonymous ? 'Anonymous' : (author?.name ?? 'Anonymous'),
      body,
      visibility: input.visibility,
      createdAt: now.toISOString(),
      prayingMemberIds: [],
      ...(anonymous || !viewer.memberId ? {} : { authorId: viewer.memberId }),
    };

    this.data.prayerRequests.push(request);
    return structuredClone(request);
  }

  commitToPray(viewer: Viewer, prayerRequestId: string): PrayerRequest {
    const memberId = requireMember(viewer, 'commit to pray');
    const request = this.data.prayerRequests.find((p) => p.id === prayerRequestId);
    if (!request || !canViewPrayerRequest(viewer, request)) {
      throw new ChurchStoreError(
        `Unknown prayer request "${prayerRequestId}".`,
        'not-found',
      );
    }
    if (!request.prayingMemberIds.includes(memberId)) {
      request.prayingMemberIds.push(memberId);
    }
    return structuredClone(request);
  }

  // ---------------------------------------------------------- announcements

  listAnnouncements(limit?: number): Announcement[] {
    const sorted = [...this.data.announcements].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.postedAt.localeCompare(a.postedAt);
    });
    const limited = limit === undefined ? sorted : sorted.slice(0, limit);
    return limited.map((a) => structuredClone(a));
  }

  // ----------------------------------------------------------------- giving

  listGivingFunds(): GivingFund[] {
    return this.data.givingFunds.map((fund) => structuredClone(fund));
  }

  // ---------------------------------------------------------------- helpers

  private mutableEvent(id: string): ChurchEvent {
    const event = this.data.events.find((e) => e.id === id);
    if (!event) {
      throw new ChurchStoreError(`Unknown event "${id}".`, 'not-found');
    }
    return event;
  }
}

export function canViewPrayerRequest(viewer: Viewer, request: PrayerRequest): boolean {
  switch (request.visibility) {
    case 'public':
      return true;
    case 'members-only':
      return viewer.memberId !== undefined;
    case 'pastoral':
      if (viewer.isPastoralStaff) return true;
      return viewer.memberId !== undefined && request.authorId === viewer.memberId;
  }
}

function requireMember(viewer: Viewer, action: string): MemberId {
  if (!viewer.memberId) {
    throw new ChurchStoreError(
      `You need to be signed in to ${action}.`,
      'unauthenticated',
    );
  }
  return viewer.memberId;
}
