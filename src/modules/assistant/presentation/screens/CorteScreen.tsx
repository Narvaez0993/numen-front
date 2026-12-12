import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RetryState, SubScreenHeader } from '@/shared/presentation/components';
import { toIsoDate } from '@/shared/presentation/utils/dates';
import { useTheme } from '@/shared/presentation/theme';

import type { AgentPlay } from '../../domain/types/AgentFeed';
import { CorteFlatView } from '../components/corte/CorteFlatView';
import { PlayAction } from '../components/corte/PlayAction';
import { StoryPlayer } from '../components/stories/StoryPlayer';
import { useCorte } from '../hooks/useCortes';
import { useMarkCorteRead } from '../hooks/useCorteMutations';

/** One Corte, as stories. */
export function CorteScreen() {
  return (
    <OutputStoriesScreen
      titleKey="assistant.corte.title"
      loadFailedKey="assistant.corte.loadFailed"
    />
  );
}

/**
 * One output — a Corte or a weekly review, by the route's `id`. It opens as
 * stories (the show); the list icon flips it into the reading view — the same
 * stories, still, one under the other. Going back to the stories lands on the
 * one the list was opened from, not on the first. Opening it is reading it.
 */
export function OutputStoriesScreen({
  titleKey,
  loadFailedKey,
}: {
  /** The header while it loads or fails. */
  titleKey: string;
  loadFailedKey: string;
}) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { theme } = useTheme();
  const { t } = useTranslation();
  const corte = useCorte(id);
  const markRead = useMarkCorteRead();
  const [mode, setMode] = useState<'stories' | 'list'>('stories');
  const [storyIndex, setStoryIndex] = useState(0);
  // Pinned once per mount: a re-render must not move the day.
  const today = useMemo(() => toIsoDate(new Date()), []);

  const unread = corte.data?.readAt === null;
  useEffect(() => {
    // Once per opening, only while unread — the server writes read_at once.
    if (unread && !markRead.isPending) markRead.mutate(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread, id]);

  const output = corte.data;
  const playAction = useCallback(
    (play: AgentPlay) =>
      output ? <PlayAction output={output} play={play} today={today} /> : null,
    [output, today],
  );

  // The fullScreenModal + fade options live statically in app/_layout.tsx:
  // set here at render time they landed after the transition started, and the
  // second opening faded in from the previous dismissal's state.
  if (corte.isLoading || corte.isError || !output) {
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: theme.colors.bgBase }}
        edges={['top']}
      >
        <SubScreenHeader title={t(titleKey)} onBack={() => router.back()} />
        {corte.isLoading ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={theme.colors.textSecondary} />
          </View>
        ) : (
          <RetryState
            titleKey={loadFailedKey}
            retryKey="assistant.errors.retry"
            onRetry={() => corte.refetch()}
          />
        )}
      </SafeAreaView>
    );
  }

  // An output without stories (an old one) has nothing to play: the list says so.
  if (mode === 'stories' && output.slides.length > 0) {
    return (
      <StoryPlayer
        corte={output}
        initialIndex={storyIndex}
        onIndexChange={setStoryIndex}
        onClose={() => router.back()}
        onOpenList={() => setMode('list')}
        playAction={playAction}
      />
    );
  }

  return (
    <CorteFlatView
      corte={output}
      onBack={() => (output.slides.length > 0 ? setMode('stories') : router.back())}
      playAction={playAction}
    />
  );
}
