import type { ChurchData } from './types.js';

/**
 * Demo congregation used by the CLI and the tests.
 *
 * Event dates are generated relative to `now` so the sample calendar always
 * has something upcoming, no matter when the app is run.
 */
export function createSeedData(now: Date = new Date()): ChurchData {
  const day = 24 * 60 * 60 * 1000;
  const at = (daysFromNow: number, hour: number, minute = 0): string => {
    const date = new Date(now.getTime() + daysFromNow * day);
    date.setHours(hour, minute, 0, 0);
    return date.toISOString();
  };

  return {
    profile: {
      name: 'Grace Community Church',
      timezone: 'America/New_York',
      address: '412 Maple Street, Springfield',
      contactEmail: 'hello@gracecommunity.example',
      about:
        'Grace Community Church is a neighbourhood congregation of about 300 people. ' +
        'We gather weekly for worship, meet midweek in small groups, and serve our ' +
        'city through food, housing and tutoring partnerships.',
      serviceTimes: [
        {
          day: 'Sunday',
          time: '09:00',
          name: 'Early Worship',
          location: 'Main Sanctuary',
        },
        {
          day: 'Sunday',
          time: '11:00',
          name: 'Late Worship (with childcare)',
          location: 'Main Sanctuary',
        },
        {
          day: 'Wednesday',
          time: '19:00',
          name: 'Midweek Prayer',
          location: 'Chapel',
        },
      ],
    },

    members: [
      {
        id: 'member-ada',
        name: 'Ada Mensah',
        email: 'ada@example.com',
        ministryIds: ['ministry-worship'],
        smallGroup: 'Tuesday North',
        joinedAt: '2019-03-10T00:00:00.000Z',
      },
      {
        id: 'member-ben',
        name: 'Ben Okafor',
        email: 'ben@example.com',
        ministryIds: ['ministry-youth', 'ministry-outreach'],
        smallGroup: 'Thursday Downtown',
        joinedAt: '2021-09-01T00:00:00.000Z',
      },
      {
        id: 'member-clara',
        name: 'Clara Whitfield',
        email: 'clara@example.com',
        ministryIds: ['ministry-care'],
        joinedAt: '2015-01-18T00:00:00.000Z',
      },
      {
        id: 'member-daniel',
        name: 'Daniel Osei',
        email: 'daniel@example.com',
        ministryIds: [],
        joinedAt: '2024-06-23T00:00:00.000Z',
      },
      {
        id: 'member-esther',
        name: 'Esther Adeyemi',
        email: 'esther@example.com',
        ministryIds: [],
        smallGroup: 'Tuesday North',
        joinedAt: '2025-11-02T00:00:00.000Z',
      },
    ],

    ministries: [
      {
        id: 'ministry-worship',
        name: 'Worship Team',
        description:
          'Vocalists, instrumentalists and audio-visual volunteers who lead Sunday gatherings.',
        leaderId: 'member-ada',
        meetsOn: 'Thursdays, 19:00, Main Sanctuary',
        openToVolunteers: true,
      },
      {
        id: 'ministry-youth',
        name: 'Youth Ministry',
        description:
          'Weekly gatherings, mentoring and summer camp for students in grades 6 through 12.',
        leaderId: 'member-ben',
        meetsOn: 'Fridays, 18:30, Youth Hall',
        openToVolunteers: true,
      },
      {
        id: 'ministry-outreach',
        name: 'Community Outreach',
        description:
          'Food pantry, winter coat drive and tutoring partnership with Springfield Elementary.',
        leaderId: 'member-ben',
        meetsOn: 'First Saturday of the month, 09:00, Fellowship Hall',
        openToVolunteers: true,
      },
      {
        id: 'ministry-care',
        name: 'Pastoral Care',
        description:
          'Hospital visits, meal trains and confidential prayer support for members in crisis.',
        leaderId: 'member-clara',
        meetsOn: 'By arrangement',
        openToVolunteers: false,
      },
    ],

    events: [
      {
        id: 'event-sunday-worship',
        title: 'Sunday Morning Worship',
        description:
          'Our weekly gathering with singing, teaching and communion. Childcare available at the 11:00 service.',
        category: 'worship',
        startsAt: at(3, 11),
        endsAt: at(3, 12, 30),
        location: 'Main Sanctuary',
        rsvps: [],
        openToVisitors: true,
      },
      {
        id: 'event-youth-night',
        title: 'Youth Night: Games and Testimony',
        description:
          'Pizza, games and a short talk from a student sharing their story. Grades 6 to 12.',
        category: 'youth',
        startsAt: at(1, 18, 30),
        endsAt: at(1, 20, 30),
        location: 'Youth Hall',
        ministryId: 'ministry-youth',
        capacity: 40,
        rsvps: ['member-ben'],
        openToVisitors: true,
      },
      {
        id: 'event-food-pantry',
        title: 'Food Pantry Distribution',
        description:
          'Sorting, packing and handing out groceries to neighbours. No experience needed.',
        category: 'outreach',
        startsAt: at(5, 9),
        endsAt: at(5, 12),
        location: 'Fellowship Hall',
        ministryId: 'ministry-outreach',
        capacity: 20,
        rsvps: ['member-ben', 'member-clara'],
        openToVisitors: true,
      },
      {
        id: 'event-midweek-prayer',
        title: 'Midweek Prayer Meeting',
        description:
          'An hour of shared prayer for the congregation, the city and the world.',
        category: 'prayer',
        startsAt: at(6, 19),
        endsAt: at(6, 20),
        location: 'Chapel',
        rsvps: [],
        openToVisitors: true,
      },
      {
        id: 'event-newcomers-lunch',
        title: 'Newcomers Lunch',
        description:
          'Meet the pastoral team over lunch and hear about life at Grace Community. Two seats left.',
        category: 'social',
        startsAt: at(10, 12, 30),
        endsAt: at(10, 14),
        location: 'Fellowship Hall',
        capacity: 4,
        rsvps: ['member-daniel', 'member-ada'],
        openToVisitors: true,
      },
      {
        id: 'event-baptism-class',
        title: 'Baptism Class',
        description:
          'A single session covering what baptism means and how our services work.',
        category: 'class',
        startsAt: at(14, 10),
        endsAt: at(14, 11, 30),
        location: 'Room 201',
        capacity: 12,
        rsvps: [],
        openToVisitors: false,
      },
    ],

    prayerRequests: [
      {
        id: 'prayer-seed-1',
        authorId: 'member-daniel',
        authorDisplayName: 'Daniel Osei',
        body: 'Starting a new job on Monday. Praying for confidence and good colleagues.',
        visibility: 'public',
        createdAt: new Date(now.getTime() - 2 * day).toISOString(),
        prayingMemberIds: ['member-ada', 'member-clara'],
      },
      {
        id: 'prayer-seed-2',
        authorDisplayName: 'Anonymous',
        body: 'Our family is going through a hard financial season. Please pray for provision.',
        visibility: 'members-only',
        createdAt: new Date(now.getTime() - 5 * day).toISOString(),
        prayingMemberIds: ['member-ben'],
      },
      {
        id: 'prayer-seed-3',
        authorId: 'member-ada',
        authorDisplayName: 'Ada Mensah',
        body: 'Ongoing health concern in my family that I would rather keep with the care team.',
        visibility: 'pastoral',
        createdAt: new Date(now.getTime() - 1 * day).toISOString(),
        prayingMemberIds: ['member-clara'],
      },
      {
        id: 'prayer-seed-4',
        authorId: 'member-ben',
        authorDisplayName: 'Ben Okafor',
        body: 'Thank you all for praying about the youth camp funding.',
        visibility: 'public',
        createdAt: new Date(now.getTime() - 20 * day).toISOString(),
        prayingMemberIds: ['member-ada'],
        answeredAt: new Date(now.getTime() - 6 * day).toISOString(),
        answerNote: 'Fully funded, with room for eight scholarship places.',
      },
    ],

    announcements: [
      {
        id: 'announcement-parking',
        title: 'Parking lot resurfacing this month',
        body: 'The north lot is closed for resurfacing. Please use the school lot across Maple Street.',
        postedAt: new Date(now.getTime() - 3 * day).toISOString(),
        pinned: true,
      },
      {
        id: 'announcement-coats',
        title: 'Winter coat drive is open',
        body: 'Drop clean, warm coats in the bins by the main entrance through the end of the month.',
        postedAt: new Date(now.getTime() - 8 * day).toISOString(),
        pinned: false,
      },
      {
        id: 'announcement-directory',
        title: 'Photo directory updates',
        body: 'Stop by the welcome desk after either service to update your household photo.',
        postedAt: new Date(now.getTime() - 12 * day).toISOString(),
        pinned: false,
      },
    ],

    givingFunds: [
      {
        id: 'fund-general',
        name: 'General Fund',
        description: 'Day-to-day ministry, staff and building costs.',
        raisedCents: 4_820_000,
      },
      {
        id: 'fund-benevolence',
        name: 'Benevolence Fund',
        description: 'Direct help with rent, utilities and groceries for people in crisis.',
        goalCents: 2_500_000,
        raisedCents: 1_640_000,
      },
      {
        id: 'fund-youth-camp',
        name: 'Youth Camp Scholarships',
        description: 'Sends students to summer camp regardless of what their family can pay.',
        goalCents: 1_200_000,
        raisedCents: 1_200_000,
      },
    ],
  };
}
