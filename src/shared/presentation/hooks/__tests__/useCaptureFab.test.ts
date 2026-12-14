/**
 * The capture button folds to its microphone once a list has moved under it,
 * and opens again when the list is back at the top.
 */

import { act, renderHook } from '@testing-library/react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

import {
  selectFabCompact,
  useCaptureFabCompact,
  useCaptureFabScroll,
} from '../useCaptureFab';

const compact = () => selectFabCompact(useCaptureFabCompact.getState());

const scrolledTo = (y: number) =>
  ({
    nativeEvent: { contentOffset: { x: 0, y } },
  }) as NativeSyntheticEvent<NativeScrollEvent>;

beforeEach(() => {
  useCaptureFabCompact.setState({ active: '/', scrolled: {} });
});

it('folds after the list moves and opens again at the top', () => {
  const { result } = renderHook(() => useCaptureFabScroll('/'));

  act(() => result.current(scrolledTo(10)));
  expect(compact()).toBe(false);

  act(() => result.current(scrolledTo(120)));
  expect(compact()).toBe(true);

  act(() => result.current(scrolledTo(0)));
  expect(compact()).toBe(false);
});

it('shows each tab the way that tab was left', () => {
  const { result } = renderHook(() => useCaptureFabScroll('/'));
  act(() => result.current(scrolledTo(300)));
  expect(compact()).toBe(true);

  act(() => useCaptureFabCompact.getState().setActive('/movements'));
  expect(compact()).toBe(false);

  act(() => useCaptureFabCompact.getState().setActive('/'));
  expect(compact()).toBe(true);
});
