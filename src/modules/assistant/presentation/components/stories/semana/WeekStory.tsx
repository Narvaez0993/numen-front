import type { ReactNode } from 'react';

import type { AgentPlay, WeekSlide } from '../../../../domain/types/AgentFeed';
import { UpcomingStory } from './UpcomingStory';
import { WeekCapsStory } from './WeekCapsStory';
import { WeekCategoriesStory } from './WeekCategoriesStory';
import { WeekCoverStory } from './WeekCoverStory';
import { WeekDaysStory } from './WeekDaysStory';
import { WeekPlayStory } from './WeekPlayStory';

export type WeekStoryProps = {
  slide: WeekSlide;
  /** The play's button — the screen passes the real `PlayAction`. */
  playAction?: (play: AgentPlay) => ReactNode;
};

/** One «Tu semana» story by its type — the same component in the player and the list. */
export function WeekStory({ slide, playAction }: WeekStoryProps) {
  switch (slide.type) {
    case 'week_cover':
      return <WeekCoverStory slide={slide} />;
    case 'week_days':
      return <WeekDaysStory slide={slide} />;
    case 'week_categories':
      return <WeekCategoriesStory slide={slide} />;
    case 'week_caps':
      return <WeekCapsStory slide={slide} />;
    case 'upcoming':
      return <UpcomingStory slide={slide} />;
    case 'week_play':
      return <WeekPlayStory slide={slide} playAction={playAction} />;
  }
}
