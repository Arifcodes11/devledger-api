/**
 * Fields that are safe to expose about a user in public API responses.
 * Never include email / emailVerified in feed, post, comment or
 * public-profile payloads.
 */
export const publicUserSelect = {
  id: true,
  name: true,
  image: true,
} as const;
