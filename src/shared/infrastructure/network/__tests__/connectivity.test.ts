/**
 * What the app knows about its connection: it starts online, the client's reports
 * flip it, and while it is offline (and only then) a probe looks for the way back.
 */

import type axiosType from 'axios';
import type { AppState as AppStateType } from 'react-native';

jest.mock('../../config/env', () => ({
  env: { apiUrl: 'http://api.test', environment: 'development' },
}));

type Connectivity = typeof import('../connectivity');
type Probe = typeof import('../connectivityProbe');

let connectivity: Connectivity;
let startProbe: Probe['startConnectivityProbe'];
let get: jest.SpyInstance;
let AppState: typeof AppStateType;

// A fresh module graph per test: the connectivity state is module-level, and the
// probe must see the same copy of axios and AppState that the test spies on.
beforeEach(() => {
  /* eslint-disable @typescript-eslint/no-require-imports -- isolateModules needs require */
  jest.isolateModules(() => {
    connectivity = require('../connectivity');
    startProbe = require('../connectivityProbe').startConnectivityProbe;
    const axios: typeof axiosType = require('axios');
    get = jest.spyOn(axios, 'get');
    AppState = require('react-native').AppState;
  });
  /* eslint-enable @typescript-eslint/no-require-imports */
  jest.useFakeTimers();
  Object.defineProperty(AppState, 'currentState', {
    value: 'active',
    configurable: true,
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('connectivity', () => {
  it('starts online, follows the reports and tells subscribers only when it changes', () => {
    const listener = jest.fn();
    const unsubscribe = connectivity.subscribe(listener);
    expect(connectivity.isOnline()).toBe(true);

    connectivity.reportReachable();
    expect(listener).not.toHaveBeenCalled();

    connectivity.reportUnreachable();
    expect(connectivity.isOnline()).toBe(false);
    connectivity.reportReachable();
    expect(connectivity.isOnline()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    connectivity.reportUnreachable();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe('the probe', () => {
  it('runs no timers and sends nothing while the app is online', () => {
    const stop = startProbe();

    jest.advanceTimersByTime(60_000);

    expect(get).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
    stop();
  });

  it('asks the API at once when the connection is lost, then every ten seconds', async () => {
    get.mockRejectedValue(new Error('still nothing'));
    const stop = startProbe();

    connectivity.reportUnreachable();
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith(
      'http://api.test/healthz',
      expect.objectContaining({ timeout: 5_000 }),
    );

    await jest.advanceTimersByTimeAsync(10_000);
    expect(get).toHaveBeenCalledTimes(2);
    expect(connectivity.isOnline()).toBe(false);
    stop();
  });

  it('brings the app back online with any answer, and stops its timer', async () => {
    get.mockResolvedValue({ status: 404 });
    const stop = startProbe();

    connectivity.reportUnreachable();
    await jest.advanceTimersByTimeAsync(0);

    expect(connectivity.isOnline()).toBe(true);
    expect(jest.getTimerCount()).toBe(0);
    stop();
  });

  it('does not probe from the background, and probes at once on coming back', async () => {
    get.mockRejectedValue(new Error('still nothing'));
    let change: (state: string) => void = () => undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, handler) => {
      change = handler as (state: string) => void;
      return { remove: jest.fn() };
    });
    const stop = startProbe();
    connectivity.reportUnreachable();
    await jest.advanceTimersByTimeAsync(0);
    get.mockClear();

    change('background');
    await jest.advanceTimersByTimeAsync(30_000);
    expect(get).not.toHaveBeenCalled();

    change('active');
    expect(get).toHaveBeenCalledTimes(1);
    stop();
  });
});
