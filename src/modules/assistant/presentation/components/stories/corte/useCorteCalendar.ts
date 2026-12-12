import { useTranslation } from 'react-i18next';

import { capitalized, monthName, shiftMonth } from '@/shared/presentation/utils/dates';

import { useStory } from '../StoryContext';

/**
 * The Corte's months, named in the user's language: «noviembre» mid-sentence,
 * «Noviembre» on its own, the next and previous ones, and any other period's.
 */
export function useCorteCalendar() {
  const { corte } = useStory();
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const first = `${corte.period}-01`;
  const nameOf = (period: string) => monthName(`${period.slice(0, 7)}-01`, language);
  return {
    language,
    year: corte.period.slice(0, 4),
    month: monthName(first, language),
    Month: capitalized(monthName(first, language)),
    previous: monthName(shiftMonth(first, -1), language),
    next: monthName(shiftMonth(first, 1), language),
    Next: capitalized(monthName(shiftMonth(first, 1), language)),
    nameOf,
    /** A weekday by its index, Monday = 0, long and as an initial. */
    day: (index: number) => t(`assistant.corte.stories.days.long.${index}`),
    dayShort: (index: number) => t(`assistant.corte.stories.days.short.${index}`),
  };
}
