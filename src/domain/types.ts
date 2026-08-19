/**
 * Core domain model for the church social app.
 *
 * Dates are ISO-8601 strings so that records can be persisted to, and read
 * from, any backing store (JSON file, SQL, Firestore) without conversion.
 */

export type MemberId = string;

export interface Member {
  id: MemberId;
  name: string;
  email?: string;
  /** Ministries the member currently serves in, by ministry id. */
  ministryIds: string[];
  /** Small group / life group the member belongs to, if any. */
  smallGroup?: string;
  joinedAt: string;
}

export type EventCategory =
  | 'worship'
  | 'small-group'
  | 'youth'
  | 'outreach'
  | 'prayer'
  | 'social'
  | 'class';

export interface ChurchEvent {
  id: string;
  title: string;
  description: string;
  category: EventCategory;
  /** ISO-8601 start timestamp. */
  startsAt: string;
  /** ISO-8601 end timestamp. */
  endsAt: string;
  location: string;
  /** Ministry that owns the event, if any. */
  ministryId?: string;
  /** Absent when the event has unlimited capacity. */
  capacity?: number;
  rsvps: MemberId[];
  /** Whether members outside the church are welcome. */
  openToVisitors: boolean;
}

/**
 * Prayer requests are the most sensitive records in the app, so visibility is
 * modelled explicitly rather than inferred.
 *
 * - `public`: visible on the congregation prayer wall
 * - `members-only`: visible to signed-in members
 * - `pastoral`: visible only to the pastoral care team
 */
export type PrayerVisibility = 'public' | 'members-only' | 'pastoral';

export interface PrayerRequest {
  id: string;
  /** Absent when the request was submitted anonymously. */
  authorId?: MemberId;
  authorDisplayName: string;
  body: string;
  visibility: PrayerVisibility;
  createdAt: string;
  /** Member ids who have committed to pray. */
  prayingMemberIds: MemberId[];
  answeredAt?: string;
  answerNote?: string;
}

export interface Ministry {
  id: string;
  name: string;
  description: string;
  leaderId: MemberId;
  meetsOn: string;
  /** Whether the ministry is currently accepting new volunteers. */
  openToVolunteers: boolean;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  postedAt: string;
  /** Announcements are surfaced first while pinned. */
  pinned: boolean;
}

export type GivingFundId = string;

export interface GivingFund {
  id: GivingFundId;
  name: string;
  description: string;
  /** Absent for general funds that have no campaign target. */
  goalCents?: number;
  raisedCents: number;
}

export interface ServiceTime {
  /** Day of week in `Intl` long format, e.g. `Sunday`. */
  day: string;
  /** 24-hour local time, e.g. `09:30`. */
  time: string;
  name: string;
  location: string;
}

export interface ChurchProfile {
  name: string;
  timezone: string;
  address: string;
  contactEmail: string;
  serviceTimes: ServiceTime[];
  /** Free-form statement of beliefs / mission used to ground agent answers. */
  about: string;
}

export interface ChurchData {
  profile: ChurchProfile;
  members: Member[];
  events: ChurchEvent[];
  prayerRequests: PrayerRequest[];
  ministries: Ministry[];
  announcements: Announcement[];
  givingFunds: GivingFund[];
}

/**
 * Who the agent is acting on behalf of. Every tool call is evaluated against
 * this so the agent can never read or write beyond the signed-in member's
 * permissions.
 */
export interface Viewer {
  memberId?: MemberId;
  /** Pastoral staff can see `pastoral` prayer requests. */
  isPastoralStaff: boolean;
}

export const ANONYMOUS_VIEWER: Viewer = { isPastoralStaff: false };
