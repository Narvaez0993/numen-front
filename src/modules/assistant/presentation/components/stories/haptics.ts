import * as Haptics from 'expo-haptics';

/**
 * The stories' four touches. `tick` when a key number lands, `reveal` when
 * something that was hidden shows up, `success` for a right guess, `select` for
 * picking among options. Fire-and-forget: a phone without a Taptic engine (or a
 * simulator) rejects, and nothing about the story should wait on it.
 */
export type HapticKind = 'tick' | 'reveal' | 'success' | 'select';

export function playHaptic(kind: HapticKind): void {
  try {
    const pending =
      kind === 'success'
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        : kind === 'select'
          ? Haptics.selectionAsync()
          : Haptics.impactAsync(
              kind === 'reveal'
                ? Haptics.ImpactFeedbackStyle.Medium
                : Haptics.ImpactFeedbackStyle.Light,
            );
    void Promise.resolve(pending).catch(() => {});
  } catch {
    // No haptics on this device — the story reads the same without them.
  }
}
