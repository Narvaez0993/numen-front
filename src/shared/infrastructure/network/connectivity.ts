/**
 * Whether the phone can reach the API, as far as the app can tell.
 *
 * There is no native connectivity module in this app, so nothing asks the OS. The
 * http client reports what its own requests saw: an answer (any status) means the
 * server is reachable, a request that died without one means it is not. Framework
 * free on purpose — the client, the query cache and the capture outbox all read it.
 */

type Listener = () => void;

let online = true;
const listeners = new Set<Listener>();

function set(next: boolean): void {
  if (online === next) return;
  online = next;
  for (const listener of [...listeners]) listener();
}

/** Starts true: the first request is what finds out otherwise. */
export function isOnline(): boolean {
  return online;
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The server answered — even with an error, it was reached. */
export function reportReachable(): void {
  set(true);
}

/** A request ended without any answer: no signal, or a server that never replied. */
export function reportUnreachable(): void {
  set(false);
}
