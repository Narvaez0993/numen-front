import { useTranslation } from 'react-i18next';

import { capitalized, monthName, weekdayShort } from '@/shared/presentation/utils/dates';

import { dayOfMonth } from '../../../utils/storyFormat';
import { weekBounds } from '../../../utils/weekStory';
import { useStory } from '../StoryContext';

/**
 * The reviewed week, named in the user's language: its Monday and Sunday, the
 * weekdays by index (Monday = 0, like every `byDay`), and a date said the long
 * way («19 de diciembre») or as a calendar tile («MAR» over «8»).
 */
export function useWeekCalendar() {
  const { corte } = useStory();
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const bounds = weekBounds(corte.period);
  const day = (index: number) => t(`assistant.corte.stories.days.long.${index}`);
  return {
    language,
    /** The week's Monday and Sunday; null for a period that is not a week. */
    bounds,
    day,
    Day: (index: number) => capitalized(day(index)),
    dayShort: (index: number) => t(`assistant.corte.stories.days.short.${index}`),
    /** `2026-12-19` → «19 de diciembre» / «December 19». */
    longDate: (iso: string) =>
      t('assistant.weekly.stories.date', {
        day: dayOfMonth(iso),
        month: monthName(iso, language),
      }),
    /** `2026-12-08` → «MAR», for the tile over the day's number. */
    tileDay: (iso: string) => weekdayShort(iso, language).toUpperCase(),
  };
}
