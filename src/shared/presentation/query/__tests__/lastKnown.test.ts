import { QueryClient } from '@tanstack/react-query';

import { lastKnown } from '../lastKnown';

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient();
});
// A cached query keeps its garbage-collection timer alive past the test.
afterEach(() => client.clear());

describe('lastKnown · yesterday’s figures while today’s have not arrived', () => {
  it('gives the data of the most recently updated successful query under the prefix', () => {
    client.setQueryData(['home', 'overview', '2026-12-11'], 'older', {
      updatedAt: 1_000,
    });
    client.setQueryData(['home', 'overview', '2026-12-12'], 'newer', {
      updatedAt: 2_000,
    });
    client.setQueryData(['budgets', 'snapshot', '2026-12-13'], 'other view', {
      updatedAt: 3_000,
    });

    expect(lastKnown<string>(client, ['home', 'overview'])).toBe('newer');
  });

  it('is undefined when nothing under the prefix has succeeded', async () => {
    await client.prefetchQuery({
      queryKey: ['home', 'overview', '2026-12-13'],
      queryFn: () => Promise.reject(new Error('offline')),
      retry: false,
    });

    expect(lastKnown(client, ['home', 'overview'])).toBeUndefined();
  });
});
