/**
 * The outbox is what keeps a capture alive between «no signal» and «saved»: it
 * must survive a restart, and it must not keep a month-old capture forever.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import { sendable, useOutboxStore, type OutboxEntry } from '../useOutboxStore';

const DAY = 24 * 60 * 60 * 1000;

const phrase = (id: string, overrides: Partial<OutboxEntry> = {}): OutboxEntry =>
  ({
    id,
    userId: 'ana',
    kind: 'phrase',
    text: 'almuerzo 15 mil',
    source: 'text',
    capturedOn: '2026-12-13',
    capturedAt: new Date().toISOString(),
    parsed: null,
    attempts: 0,
    blocked: null,
    ...overrides,
  }) as OutboxEntry;

beforeEach(async () => {
  await AsyncStorage.clear();
  useOutboxStore.setState({ entries: [], hydrated: false, sending: false });
});

describe('outbox store', () => {
  it('keeps, updates, blocks and removes entries', () => {
    const store = useOutboxStore.getState();
    store.enqueue(phrase('a'));
    store.enqueue(phrase('b'));

    store.update('a', { attempts: 2 });
    store.block('b', { reason: 'quota', message: null });
    store.remove('missing');

    const [a, b] = useOutboxStore.getState().entries;
    expect(a).toMatchObject({ id: 'a', attempts: 2, blocked: null });
    expect(b).toMatchObject({ id: 'b', blocked: { reason: 'quota' } });

    useOutboxStore.getState().remove('a');
    expect(useOutboxStore.getState().entries.map((entry) => entry.id)).toEqual(['b']);
  });

  it('drops everything of a deleted account, and nothing of anyone else', () => {
    const store = useOutboxStore.getState();
    store.enqueue(phrase('mine'));
    store.enqueue(phrase('blocked', { blocked: { reason: 'quota', message: null } }));
    store.enqueue(phrase('theirs', { userId: 'laura' }));

    store.removeForUser('ana');

    expect(useOutboxStore.getState().entries.map((entry) => entry.id)).toEqual([
      'theirs',
    ]);
  });

  it('offers a user only their own unblocked entries, oldest first', () => {
    const entries = [
      phrase('late', { capturedAt: '2026-12-13T10:00:00.000Z' }),
      phrase('early', { capturedAt: '2026-12-13T08:00:00.000Z' }),
      phrase('blocked', { blocked: { reason: 'unclear', message: null } }),
      phrase('theirs', { userId: 'laura' }),
    ];

    expect(sendable(entries, 'ana').map((entry) => entry.id)).toEqual(['early', 'late']);
  });

  it('comes back from the phone after a restart, without the entries older than 30 days', async () => {
    const fresh = phrase('fresh');
    const stale = phrase('stale', {
      capturedAt: new Date(Date.now() - 31 * DAY).toISOString(),
    });
    await AsyncStorage.setItem(
      'deshka.outbox',
      JSON.stringify({ state: { entries: [stale, fresh] }, version: 0 }),
    );

    await useOutboxStore.persist.rehydrate();

    const { entries, hydrated } = useOutboxStore.getState();
    expect(hydrated).toBe(true);
    expect(entries.map((entry) => entry.id)).toEqual(['fresh']);
  });
});
