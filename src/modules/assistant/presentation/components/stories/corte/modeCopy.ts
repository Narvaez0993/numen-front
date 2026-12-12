import type { TFunction } from 'i18next';

/**
 * The month's mode is a key the server picks; its title is the client's words
 * («hormiga» → «Modo hormiga»). The traits under it arrive already worded.
 */
export const MODE_KEYS = [
  'hormiga',
  'mano_firme',
  'fin_de_semana',
  'piloto_automatico',
  'antojos',
  'ahorro',
] as const;

/** «Modo hormiga». An unknown key still reads as words, never as `snake_case`. */
export function modeName(key: string, t: TFunction): string {
  const fallback = key.replace(/_/g, ' ');
  return t(`assistant.corte.stories.mode.names.${key}`, {
    defaultValue: fallback.charAt(0).toUpperCase() + fallback.slice(1),
  });
}

/** The art on the mode card, for the modes that are not ants. */
export const MODE_ICON: Record<string, string> = {
  mano_firme: 'target',
  fin_de_semana: 'sun',
  piloto_automatico: 'refresh',
  antojos: 'heart',
  ahorro: 'pig-money',
};
