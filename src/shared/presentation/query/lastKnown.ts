import type { QueryClient, QueryKey } from '@tanstack/react-query';

/**
 * The data of the most recently updated successful query whose key starts with
 * `keyPrefix`.
 *
 * Day-keyed views (`['home', 'overview', today]`) are a different query every
 * morning, so a cold start on a new day has nothing under its own key. Offline that
 * would be a skeleton forever; as `placeholderData` this shows yesterday's figures
 * until today's arrive.
 */
export function lastKnown<T>(
  queryClient: QueryClient,
  keyPrefix: QueryKey,
): T | undefined {
  let latest: { at: number; data: T } | undefined;
  for (const query of queryClient.getQueryCache().findAll({ queryKey: keyPrefix })) {
    if (query.state.status !== 'success') continue;
    if (latest === undefined || query.state.dataUpdatedAt > latest.at) {
      latest = { at: query.state.dataUpdatedAt, data: query.state.data as T };
    }
  }
  return latest?.data;
}
