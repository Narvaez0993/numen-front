import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { noticesSource } from '@/core/di/container';

import { gapToTell, keepAliveStep, type ReaderGap } from '../../domain';
import { useDetectedStore } from '../stores/useDetectedStore';
import { useNoticeAccessState } from './useNoticeAccessState';

/**
 * Whether the phone is letting Deshka stay attentive, and what to do about it.
 *
 * Some phones close the app and do not bring the reader back. The app cannot
 * read that setting: it can take the person to it, remember that they said it
 * is on, and notice afterwards if the reader was gone for a long stretch.
 */
export function useKeepAlive(): {
  step: 'hidden' | 'todo' | 'done';
  /** The gap to tell the person about on Home, or `null`. */
  gap: ReaderGap | null;
  openSettings: () => void;
  confirm: () => void;
  dismissGap: () => void;
} {
  const access = useNoticeAccessState();
  const hydrated = useDetectedStore((s) => s.hydrated);
  const confirmedAt = useDetectedStore((s) => s.keepAliveConfirmedAt);
  const dismissedGapAt = useDetectedStore((s) => s.dismissedGapAt);
  const [gap, setGap] = useState(() => noticesSource.lastGap());
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setGap(noticesSource.lastGap());
    });
    return () => subscription.remove();
  }, []);

  const input = {
    granted: access.granted,
    manufacturer: noticesSource.manufacturer(),
    gap,
    confirmedAt,
    dismissedGapAt,
  };
  const told = hydrated ? gapToTell(input) : null;
  return {
    step: hydrated ? keepAliveStep(input) : 'hidden',
    gap: told,
    openSettings: () => noticesSource.openAutostartSettings(),
    confirm: () => useDetectedStore.getState().confirmKeepAlive(Date.now()),
    dismissGap: () => {
      if (told) useDetectedStore.getState().dismissGap(told.endedAt);
    },
  };
}
