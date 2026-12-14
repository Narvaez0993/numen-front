import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  dehydrate,
  hydrate,
  type DehydratedState,
  type Query,
  type QueryClient,
} from '@tanstack/react-query';
import { AppState } from 'react-native';

/**
 * The query cache, kept on the phone so the app opens with the last data it had.
 *
 * Hand-rolled over `dehydrate` / `hydrate` instead of the persister packages: the
 * app needs exactly four rules — one copy per user, a week's shelf life, a size
 * that fits an Android row, and a few queries that must never be written.
 */

const STORAGE_KEY = 'deshka.queryCache';
const VERSION = 1;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
/** Android's SQLite-backed storage chokes on a row near 2 MB; stay well under. */
const MAX_BYTES = 1.5 * 1024 * 1024;
const SAVE_EVERY_MS = 1_000;

/**
 * Query-key prefixes that never reach the disk. `auth/me` holds a class instance
 * with a Date, which JSON would flatten into something that is not the same thing;
 * the chat history is long, private and re-fetched anyway. The second one mirrors
 * `CHAT_HISTORY_KEY` — shared code cannot import a module's — and a test pins them.
 */
const NEVER_PERSISTED: readonly (readonly string[])[] = [
  ['auth', 'me'],
  ['assistant', 'history'],
];

type Stored = {
  v: typeof VERSION;
  userId: string;
  savedAt: number;
  state: DehydratedState;
};

const excluded = (query: Query) =>
  NEVER_PERSISTED.some((prefix) => prefix.every((part, i) => query.queryKey[i] === part));

const persistable = (query: Query, now: number) =>
  query.state.status === 'success' &&
  now - query.state.dataUpdatedAt <= MAX_AGE_MS &&
  !excluded(query);

/** Newest first, as many as fit in the budget: what is dropped is the oldest. */
function fitInBudget(queries: DehydratedState['queries']): DehydratedState['queries'] {
  const newestFirst = [...queries].sort(
    (a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt,
  );
  const kept: DehydratedState['queries'] = [];
  let bytes = 0;
  for (const query of newestFirst) {
    bytes += JSON.stringify(query).length + 1;
    if (bytes > MAX_BYTES) break;
    kept.push(query);
  }
  return kept;
}

export async function saveCache(queryClient: QueryClient, userId: string): Promise<void> {
  try {
    const now = Date.now();
    const state = dehydrate(queryClient, {
      shouldDehydrateQuery: (query) => persistable(query, now),
      shouldDehydrateMutation: () => false,
    });
    // An empty cache is not worth a write — and writing it could replace a good
    // copy with nothing, in the instant before the restore has put its data back.
    if (state.queries.length === 0) return;
    const stored: Stored = {
      v: VERSION,
      userId,
      savedAt: now,
      state: { mutations: [], queries: fitInBudget(state.queries) },
    };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // The cache is a courtesy: a failed write must never reach the person.
  }
}

function isStored(value: unknown): value is Stored {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<Stored>;
  return (
    candidate.v === VERSION &&
    typeof candidate.userId === 'string' &&
    typeof candidate.savedAt === 'number' &&
    typeof candidate.state === 'object' &&
    candidate.state !== null &&
    Array.isArray(candidate.state.queries)
  );
}

/** Puts the saved copy back, only if it is this user's and fresh. Never throws. */
export async function restoreCache(
  queryClient: QueryClient,
  userId: string,
): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw === null) return;
    const stored: unknown = JSON.parse(raw);
    if (
      !isStored(stored) ||
      stored.userId !== userId ||
      Date.now() - stored.savedAt > MAX_AGE_MS
    ) {
      await AsyncStorage.removeItem(STORAGE_KEY);
      return;
    }
    hydrate(queryClient, stored.state);
  } catch {
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
  }
}

let pendingSave: ReturnType<typeof setTimeout> | null = null;

function cancelPendingSave(): void {
  if (pendingSave !== null) clearTimeout(pendingSave);
  pendingSave = null;
}

/** Signing out: nothing of the account stays on the phone, not even a write in flight. */
export async function clearCache(): Promise<void> {
  cancelPendingSave();
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing more to do: the next restore also checks the user.
  }
}

/**
 * Saves after new data arrives (at most once a second) and once more when the app
 * leaves the foreground, which is the last chance before it can be killed. The user
 * is read when the write happens, not when it was scheduled: a sign-out in between
 * must not leave the old account's data behind under nobody's name.
 */
export function startCachePersistence(
  queryClient: QueryClient,
  currentUserId: () => string | null,
): () => void {
  const saveNow = () => {
    cancelPendingSave();
    const userId = currentUserId();
    if (userId !== null) void saveCache(queryClient, userId);
  };

  const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
    // Only new data is worth a write. Screens coming and going fire this too, and
    // on a slow phone a write per tap is felt.
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    if (pendingSave !== null) return;
    pendingSave = setTimeout(saveNow, SAVE_EVERY_MS);
  });
  const appState = AppState.addEventListener('change', (next) => {
    if (next !== 'active') saveNow();
  });

  return () => {
    unsubscribe();
    appState.remove();
    cancelPendingSave();
  };
}
