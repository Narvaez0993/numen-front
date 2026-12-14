import axios from 'axios';
import { AppState } from 'react-native';

import { env } from '../config/env';

import { isOnline, reportReachable, subscribe } from './connectivity';

const PROBE_TIMEOUT_MS = 5_000;
const PROBE_EVERY_MS = 10_000;

/**
 * Finds the way back online. Requests can only report failures while the app is
 * making them, and an offline app makes none, so while it is offline (and in the
 * foreground) this asks the API a question nobody else is waiting on.
 *
 * It probes at once when the connection is lost — so one slow request never leaves
 * the app wrongly «offline» for long — then every ten seconds, and again the moment
 * the app comes back to the foreground. Any HTTP answer counts: the point is that
 * the server was reached, not that it was happy. While online no timer exists.
 *
 * Plain axios, not the app's client: no token, and its failures must not feed back
 * into the very state it is checking.
 */
export function startConnectivityProbe(): () => void {
  let timer: ReturnType<typeof setInterval> | null = null;
  let probing = false;
  let foreground = AppState.currentState === 'active';

  const probe = async () => {
    if (probing) return;
    probing = true;
    try {
      await axios.get(`${env.apiUrl}/healthz`, {
        timeout: PROBE_TIMEOUT_MS,
        validateStatus: () => true,
      });
      reportReachable();
    } catch {
      // Still no answer: the next tick tries again.
    } finally {
      probing = false;
    }
  };

  const stop = () => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };

  const sync = () => {
    if (isOnline() || !foreground) {
      stop();
      return;
    }
    if (timer !== null) return;
    void probe();
    timer = setInterval(() => void probe(), PROBE_EVERY_MS);
  };

  const unsubscribe = subscribe(sync);
  const appState = AppState.addEventListener('change', (next) => {
    foreground = next === 'active';
    sync();
  });
  sync();

  return () => {
    stop();
    unsubscribe();
    appState.remove();
  };
}
