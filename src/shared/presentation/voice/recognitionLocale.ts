/**
 * Which BCP-47 tag the recognizer should listen in. The device's own locales
 * win (they are supported by construction); the app language only picks WHICH
 * of them. With no match the home currency says which country's dialect to try,
 * and past that we fall back to the product's home dialects.
 */

import type { CurrencyCode } from '@/shared/domain';

export const FALLBACK_LOCALE: Record<'es' | 'en', string> = {
  // Colombia-first product: the slang the prompt understands ("lucas", "mil")
  // is the slang this dialect hears best.
  es: 'es-CO',
  en: 'en-US',
};

/** A second chance when the recognizer rejects the first tag. */
export const RETRY_LOCALE: Record<'es' | 'en', string> = {
  es: 'es-ES',
  en: 'en-US',
};

export function appLanguageKey(appLanguage: string): 'es' | 'en' {
  return appLanguage.startsWith('en') ? 'en' : 'es';
}

/**
 * The dialect of the country a home currency belongs to, for when the device
 * offers none in the app language (a phone set to English, the app in Spanish):
 * someone who keeps their money in Mexican pesos most likely speaks like Mexico.
 * A currency missing here — or one side of it — falls back to the product's home
 * dialects above. COP is left out on purpose: it IS that fallback.
 */
const CURRENCY_LOCALE: Partial<
  Record<CurrencyCode, Partial<Record<'es' | 'en', string>>>
> = {
  USD: { es: 'es-US', en: 'en-US' },
  EUR: { es: 'es-ES' },
  MXN: { es: 'es-MX' },
  CLP: { es: 'es-CL' },
  ARS: { es: 'es-AR' },
  PEN: { es: 'es-PE' },
  UYU: { es: 'es-UY' },
  PYG: { es: 'es-PY' },
  CRC: { es: 'es-CR' },
  GTQ: { es: 'es-GT' },
  DOP: { es: 'es-DO' },
  GBP: { es: 'es-ES', en: 'en-GB' },
  CAD: { es: 'es-US', en: 'en-CA' },
};

export function resolveRecognitionLocale(
  appLanguage: string,
  deviceTags: string[],
  homeCurrency?: CurrencyCode,
): string {
  const key = appLanguageKey(appLanguage);
  const match = deviceTags.find((tag) => tag.toLowerCase().startsWith(`${key}-`));
  if (match) return match;
  const byCurrency = homeCurrency ? CURRENCY_LOCALE[homeCurrency]?.[key] : undefined;
  return byCurrency ?? FALLBACK_LOCALE[key];
}
