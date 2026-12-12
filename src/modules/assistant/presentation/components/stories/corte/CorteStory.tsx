import type { ReactNode } from 'react';

import type { AgentPlay, CorteSlide } from '../../../../domain/types/AgentFeed';
import { CapsStory } from './CapsStory';
import { CategoriesStory } from './CategoriesStory';
import { FixedChargesStory } from './FixedChargesStory';
import { IncomeVsSpendStory } from './IncomeVsSpendStory';
import { ModeStory } from './ModeStory';
import { MonthLineStory } from './MonthLineStory';
import { NextMonthStory } from './NextMonthStory';
import type { ShareCardKind } from './ShareCards';
import { type ShareAction, ShareStory } from './ShareStory';
import { SmallPurchasesStory } from './SmallPurchasesStory';
import { WeekdaysStory } from './WeekdaysStory';

export type CorteStoryProps = {
  slide: CorteSlide;
  /** The play's button — the screen passes the real `PlayAction`. */
  playAction?: (play: AgentPlay) => ReactNode;
  /** «Compartir» / «Guardar» on the last story (image export is Phase 4). */
  onShare?: (card: ShareCardKind, action: ShareAction) => void;
};

/** One Corte story by its type — the same component in the player and the list. */
export function CorteStory({ slide, playAction, onShare }: CorteStoryProps) {
  switch (slide.type) {
    case 'month_line':
      return <MonthLineStory slide={slide} />;
    case 'income_vs_spend':
      return <IncomeVsSpendStory slide={slide} />;
    case 'categories':
      return <CategoriesStory slide={slide} />;
    case 'small_purchases':
      return <SmallPurchasesStory slide={slide} />;
    case 'weekdays':
      return <WeekdaysStory slide={slide} />;
    case 'caps':
      return <CapsStory slide={slide} />;
    case 'fixed_charges':
      return <FixedChargesStory slide={slide} />;
    case 'mode':
      return <ModeStory slide={slide} />;
    case 'next_month':
      return <NextMonthStory slide={slide} playAction={playAction} />;
    case 'share':
      return <ShareStory slide={slide} onShare={onShare} />;
  }
}
