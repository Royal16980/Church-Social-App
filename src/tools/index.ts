import type { ChurchStore } from '../domain/church-store.js';
import type { Viewer } from '../domain/types.js';
import { createCommunityTools } from './community.js';
import { createEventTools } from './events.js';
import { createPrayerTools } from './prayer.js';

/**
 * Builds the full tool set for one viewer.
 *
 * The viewer is captured in the closure rather than passed as a tool argument,
 * so the model cannot act as somebody else by inventing a member id.
 */
export function createChurchTools(store: ChurchStore, viewer: Viewer) {
  return {
    ...createEventTools(store, viewer),
    ...createPrayerTools(store, viewer),
    ...createCommunityTools(store, viewer),
  };
}

export type ChurchTools = ReturnType<typeof createChurchTools>;

export { createCommunityTools, createEventTools, createPrayerTools };
export * from './shared.js';
