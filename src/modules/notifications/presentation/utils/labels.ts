import type { TFunction } from 'i18next';

import type { RemindWhen } from '../../domain';

/** «8:00 a. m.» / “8:00 AM”, for a whole hour of the day (0–23). */
export function hourLabel(hour: number, language: string): string {
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  const morning = hour < 12;
  if (language.startsWith('en')) return `${twelve}:00 ${morning ? 'AM' : 'PM'}`;
  return `${twelve}:00 ${morning ? 'a. m.' : 'p. m.'}`;
}

/** The short name of a choice, as a row shows it: «Un día antes», «No avisar». */
export function remindLabel(t: TFunction, remind: RemindWhen): string {
  return t(`reminders.when.${remind}`);
}

/** When a payment comes around, in words: «El 15 de cada mes», «Cada semana». */
export function cadenceLabel(
  t: TFunction,
  frequency: 'weekly' | 'monthly' | 'yearly',
  day: number,
  /** `inline` reads mid-sentence: «el 15 de cada mes» rather than «El 15…». */
  form: 'line' | 'inline' = 'line',
): string {
  if (frequency === 'weekly') return t(`reminders.cadence.${form}.weekly`);
  if (frequency === 'yearly') return t(`reminders.cadence.${form}.yearly`);
  return t(`reminders.cadence.${form}.monthly`, { day });
}
