/**
 * How the stories SAY their numbers. Nothing here measures anything — the server
 * did — it only turns a fraction into «19 %», a big amount into «$3,0 M», and a
 * template sentence into the pieces the screen emphasises.
 */
import { type CurrencyCode, MINOR_UNIT_EXPONENT } from '@/shared/domain';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import {
  MONEY_SYMBOL_CLASS,
  currencySymbol,
} from '@/shared/presentation/utils/formatMoney';

/** The non-breaking space: «12 %» must never wrap between the number and its sign. */
export const NBSP = '\u00A0';
/** The typographic minus, not the hyphen: «−12 %». */
export const MINUS = '\u2212';

function baseLanguage(language: string): 'es' | 'en' {
  return language.split('-')[0] === 'en' ? 'en' : 'es';
}

/** `0.19` → `19` — the whole percent a fraction reads as, without its sign. */
export function pctNumber(fraction: number): number {
  return Math.round(Math.abs(fraction) * 100);
}

/**
 * `0.19` → «19 %» in Spanish (RAE spacing, non-breaking), «19%» in English.
 * `signed` adds «−» / «+» — for a change, never for a share.
 */
export function formatPct(
  fraction: number,
  language: string,
  options: { signed?: boolean } = {},
): string {
  const value = pctNumber(fraction);
  const sign = options.signed && value !== 0 ? (fraction < 0 ? MINUS : '+') : '';
  const gap = baseLanguage(language) === 'es' ? NBSP : '';
  return `${sign}${value}${gap}%`;
}

/**
 * A big amount said the short way, for the cover's month labels:
 * `2_846_300` → «$2,8 M» / «$2.8M», `386_400` → «$386 mil» / «$386k».
 * Under a thousand it is just the amount.
 */
export function formatMoneyShort(
  minor: number,
  language: string,
  currency: CurrencyCode = useCurrencyStore.getState().currency,
): string {
  const major = minor / 10 ** MINOR_UNIT_EXPONENT[currency];
  const sign = major < 0 ? '-' : '';
  const value = Math.abs(major);
  const es = baseLanguage(language) === 'es';
  const decimal = es ? ',' : '.';
  const symbol = currencySymbol(currency);
  if (value >= 1_000_000) {
    const millions = (Math.round(value / 100_000) / 10).toFixed(1).replace('.', decimal);
    return es ? `${sign}${symbol}${millions}${NBSP}M` : `${sign}${symbol}${millions}M`;
  }
  if (value >= 1_000) {
    const thousands = Math.round(value / 1_000);
    return es
      ? `${sign}${symbol}${thousands}${NBSP}mil`
      : `${sign}${symbol}${thousands}k`;
  }
  return `${sign}${symbol}${Math.round(value)}`;
}

/** Spaces before a percent sign become non-breaking — the server writes «12 %». */
export function tidyText(text: string): string {
  return text.replace(/ %/g, `${NBSP}%`);
}

/**
 * The story's template sentence as headline + the rest. «Domicilios creció 42 %.
 * Mercado y Transporte quedaron por debajo de lo normal.» is a title and a lead;
 * one sentence is all title. Only a stop FOLLOWED BY A SPACE ends a sentence, so
 * «$1.234.567» never splits.
 */
export function splitHeadline(text: string): { title: string; lead: string | null } {
  const clean = tidyText(text.trim());
  const match = /[.!?…](?=\s+\S)/.exec(clean);
  if (!match) return { title: clean, lead: null };
  const cut = match.index + 1;
  return { title: clean.slice(0, cut), lead: clean.slice(cut).trim() };
}

/**
 * The lead under a headline the client already draws. When the server's sentence
 * opens with that same headline («37 compras pequeñas sumaron $208.500. Juntas
 * son…» under a counting «37 compras pequeñas sumaron $208.500.»), only the rest
 * is the lead; a sentence that opens differently is kept whole — nothing the
 * server wrote is lost to a guess.
 */
export function leadAfterHeadline(text: string, headlineHas: string[]): string | null {
  const { title, lead } = splitHeadline(text);
  return headlineHas.every((token) => title.includes(token))
    ? lead
    : tidyText(text.trim());
}

/** Where an amount starts, with any symbol the formatter prints. */
const AMOUNT_START = new RegExp(`${MONEY_SYMBOL_CLASS}\\d`);

/**
 * A sentence without its lead-in when the lead-in is the figure the story already
 * shows big: «Te quedaron $797.750: guardaste el 23 %…» under a counting
 * $797.750 reads «Guardaste el 23 %…». Only a first clause that ends in a colon
 * and carries an amount is dropped; anything else stays as written.
 */
export function withoutLeadIn(text: string): string {
  const clean = tidyText(text.trim());
  const colon = clean.indexOf(': ');
  if (colon < 0) return clean;
  const head = clean.slice(0, colon);
  const endsSentence = /[.!?…]/.test(head.replace(/\d[.,]\d/g, ''));
  if (endsSentence || !AMOUNT_START.test(head)) return clean;
  const rest = clean.slice(colon + 2);
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

export type Highlight = { text: string; kind: 'plain' | 'money' | 'pct' };

/** An amount with any symbol the formatter prints, or a percent. */
const HIGHLIGHT = new RegExp(
  `([\\u2212-]?${MONEY_SYMBOL_CLASS}\\d[\\d.,]*\\d|[\\u2212-]?${MONEY_SYMBOL_CLASS}\\d|[\\u2212+-]?\\d+(?:[.,]\\d+)?[\\s\\u00A0]?%)`,
  'g',
);

/**
 * The sentence in runs: the amounts and the percents are what the eye should
 * land on, so the lead sets them in ink. Amounts stay their own run because in
 * privacy mode they — and only they — are masked.
 */
export function highlightRuns(text: string): Highlight[] {
  const clean = tidyText(text);
  const runs: Highlight[] = [];
  let last = 0;
  for (const match of clean.matchAll(HIGHLIGHT)) {
    const index = match.index ?? 0;
    if (index > last) runs.push({ text: clean.slice(last, index), kind: 'plain' });
    const token = match[0];
    runs.push({ text: token, kind: token.includes('%') ? 'pct' : 'money' });
    last = index + token.length;
  }
  if (last < clean.length) runs.push({ text: clean.slice(last), kind: 'plain' });
  return runs;
}

/** The marker an animated node takes inside a translated sentence. */
export function nodeMarker(index: number): string {
  return `§${index}§`;
}

/**
 * A translated sentence with markers, split around them: «§0§ compras pequeñas
 * sumaron §1§.» → `[0, ' compras pequeñas sumaron ', 1, '.']`. The numbers count
 * up in place, inside the sentence the translator wrote.
 */
export function splitMarkers(text: string): (string | number)[] {
  const parts: (string | number)[] = [];
  for (const piece of text.split(/(§\d+§)/)) {
    if (piece === '') continue;
    const marker = /^§(\d+)§$/.exec(piece);
    parts.push(marker ? Number(marker[1]) : piece);
  }
  return parts;
}

/**
 * The dots of «lo hormiga»: one per purchase, coloured by its group, in group
 * order. Past `max` they are scaled down proportionally — every group keeps at
 * least one dot, so no group the legend names goes missing from the picture.
 */
export function dotGroups(counts: number[], max: number): number[] {
  const total = counts.reduce((sum, c) => sum + Math.max(0, c), 0);
  if (total === 0) return [];
  const scale = total > max ? max / total : 1;
  const dots = counts.map((count) =>
    count > 0 ? Math.max(1, Math.round(count * scale)) : 0,
  );
  // Rounding up the small groups can overshoot: the extra comes off the biggest.
  let extra =
    dots.reduce((sum, d) => sum + d, 0) - Math.max(max, dots.filter(Boolean).length);
  while (extra > 0) {
    const most = Math.max(...dots);
    if (most <= 1) break;
    dots[dots.indexOf(most)] = most - 1;
    extra -= 1;
  }
  return dots.flatMap((count, group) => Array.from({ length: count }, () => group));
}

/** `2026-12-10` → `10`: the day of the month a charge falls due on. */
export function dayOfMonth(iso: string): number {
  return Number(iso.slice(8, 10));
}

/** The first letter of a name, for the fixed charges' little tiles. */
export function initial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '·';
}
