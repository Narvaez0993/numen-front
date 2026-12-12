import type { ReactNode } from 'react';

import { type AgentPlay, isWeekSlide, type Slide } from '../../../domain/types/AgentFeed';
import { CorteStory } from './corte/CorteStory';
import type { ShareCardKind } from './corte/ShareCards';
import type { ShareAction } from './corte/ShareStory';
import { WeekStory } from './semana/WeekStory';

type Props = {
  slide: Slide;
  /** The play's button — the screen passes the real `PlayAction`. */
  playAction?: (play: AgentPlay) => ReactNode;
  /** The Corte's share story only. */
  onShare?: (card: ShareCardKind, action: ShareAction) => void;
};

/**
 * Any story, by its family: the week's six or the Corte's ten. The player and
 * the list both draw through here, so one engine plays both.
 */
export function Story({ slide, playAction, onShare }: Props) {
  return isWeekSlide(slide) ? (
    <WeekStory slide={slide} playAction={playAction} />
  ) : (
    <CorteStory slide={slide} playAction={playAction} onShare={onShare} />
  );
}
