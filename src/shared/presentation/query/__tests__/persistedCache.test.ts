/**
 * The cache on the phone: it comes back for the same user, and only for them,
 * while it is fresh; it never holds the queries that cannot survive JSON; and it
 * leaves with the account.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';

import { CHAT_HISTORY_KEY } from '@/modules/assistant/presentation/hooks/useChatHistory';
import { ME_KEY } from '@/modules/auth/presentation/hooks/useMe';

import {
  clearCache,
  restoreCache,
  saveCache,
  startCachePersistence,
} from '../persistedCache';

// The key constants live in hooks that pull in the DI container, which reads env.
jest.mock('@/shared/infrastructure/config/env', () => ({
  env: { apiUrl: 'http://api.test', environment: 'development' },
}));

const STORAGE_KEY = 'deshka.queryCache';
const DAY = 24 * 60 * 60 * 1000;

// Cleared after each test: a cached query keeps its garbage-collection timer alive.
const clients: QueryClient[] = [];
const newClient = () => {
  const client = new QueryClient();
  clients.push(client);
  return client;
};
const stored = async () => {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw === null ? null : JSON.parse(raw);
};

beforeEach(async () => {
  await AsyncStorage.clear();
});

afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('saveCache and restoreCache', () => {
  it('brings back the same data for the same user', async () => {
    const before = newClient();
    before.setQueryData(['home', 'overview', '2026-12-13'], { net: 1200 });
    await saveCache(before, 'ana');

    const after = newClient();
    await restoreCache(after, 'ana');

    expect(after.getQueryData(['home', 'overview', '2026-12-13'])).toEqual({ net: 1200 });
  });

  it('discards the copy of another user, and deletes it', async () => {
    const before = newClient();
    before.setQueryData(['home'], { net: 1 });
    await saveCache(before, 'ana');

    const after = newClient();
    await restoreCache(after, 'laura');

    expect(after.getQueryData(['home'])).toBeUndefined();
    expect(await stored()).toBeNull();
  });

  it('discards an expired copy without throwing', async () => {
    const before = newClient();
    before.setQueryData(['home'], { net: 1 });
    await saveCache(before, 'ana');
    const old = await stored();
    old.savedAt = Date.now() - 8 * DAY;
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(old));

    const after = newClient();
    await expect(restoreCache(after, 'ana')).resolves.toBeUndefined();

    expect(after.getQueryData(['home'])).toBeUndefined();
    expect(await stored()).toBeNull();
  });

  it('discards a copy it cannot read, or of another version, without throwing', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, '{not json');
    await expect(restoreCache(newClient(), 'ana')).resolves.toBeUndefined();
    expect(await stored()).toBeNull();

    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        v: 0,
        userId: 'ana',
        savedAt: Date.now(),
        state: { queries: [] },
      }),
    );
    await expect(restoreCache(newClient(), 'ana')).resolves.toBeUndefined();
    expect(await stored()).toBeNull();
  });

  it('never writes the profile, the chat history, failures or week-old data', async () => {
    const client = newClient();
    client.setQueryData(ME_KEY, { createdAt: new Date() });
    client.setQueryData(CHAT_HISTORY_KEY, { messages: [] });
    client.setQueryData(['movements', 'list'], [1, 2]);
    client.setQueryData(
      ['goals', 'snapshot'],
      { old: true },
      { updatedAt: Date.now() - 8 * DAY },
    );
    await client.prefetchQuery({
      queryKey: ['budgets'],
      queryFn: () => Promise.reject(new Error('nope')),
      retry: false,
    });

    await saveCache(client, 'ana');

    const keys = (await stored()).state.queries.map(
      (query: { queryKey: unknown[] }) => query.queryKey[0],
    );
    expect(keys).toEqual(['movements']);
  });

  it('drops the oldest queries until the copy fits in 1.5 MB', async () => {
    const client = newClient();
    const big = 'x'.repeat(600_000);
    client.setQueryData(['a'], big, { updatedAt: Date.now() - 3000 });
    client.setQueryData(['b'], big, { updatedAt: Date.now() - 2000 });
    client.setQueryData(['c'], big, { updatedAt: Date.now() - 1000 });

    await saveCache(client, 'ana');

    const saved = await stored();
    expect(
      saved.state.queries.map((q: { queryKey: unknown[] }) => q.queryKey[0]),
    ).toEqual(['c', 'b']);
    expect(JSON.stringify(saved).length).toBeLessThan(1.5 * 1024 * 1024);
  });
});

describe('clearCache', () => {
  it('removes the copy and cancels a write that was waiting', async () => {
    jest.useFakeTimers();
    const client = newClient();
    const stop = startCachePersistence(client, () => 'ana');
    client.setQueryData(['home'], { net: 1 });

    await clearCache();
    await jest.advanceTimersByTimeAsync(5_000);

    expect(await stored()).toBeNull();
    stop();
  });

  it('writes after a change, once a second, for the user signed in at that moment', async () => {
    jest.useFakeTimers();
    const client = newClient();
    let user: string | null = 'ana';
    const stop = startCachePersistence(client, () => user);

    client.setQueryData(['home'], { net: 1 });
    client.setQueryData(['home'], { net: 2 });
    await jest.advanceTimersByTimeAsync(1_000);
    expect((await stored()).userId).toBe('ana');

    user = null;
    await AsyncStorage.clear();
    client.setQueryData(['home'], { net: 3 });
    await jest.advanceTimersByTimeAsync(1_000);
    expect(await stored()).toBeNull();
    stop();
  });

  it('does not write when nothing new arrived', async () => {
    jest.useFakeTimers();
    const client = newClient();
    client.setQueryData(['home'], { net: 1 });
    const stop = startCachePersistence(client, () => 'ana');

    // A screen asking again, or leaving: the data on the phone is still the same.
    await client.invalidateQueries({ queryKey: ['home'] });
    await jest.advanceTimersByTimeAsync(1_000);

    expect(await stored()).toBeNull();
    stop();
  });
});
