export const LotChangeType = {
  Created: 'LOT_CREATED',
  Updated: 'LOT_UPDATED',
  Published: 'LOT_PUBLISHED',
  Withdrawn: 'LOT_WITHDRAWN',
  Deactivated: 'LOT_DEACTIVATED',
  MediaAttached: 'LOT_MEDIA_ATTACHED',
  MediaUpdated: 'LOT_MEDIA_UPDATED',
  MediaRemoved: 'LOT_MEDIA_REMOVED',
  Opened: 'LOT_OPENED',
  Closed: 'LOT_CLOSED',
} as const;

export type LotChangeType = (typeof LotChangeType)[keyof typeof LotChangeType];
