import { type CurrencyCode, MINOR_UNIT_EXPONENT } from '@/shared/domain';

import type { BankId, NoticeKind, ParsedNotice, RawNotice } from './types/BankNotice';

/**
 * Reads a bank's notification.
 *
 * The rule of this file is that a wrong reading is worse than no reading: a
 * notice becomes a payment only when it names a bank, says what the money did
 * with a verb this file knows, and carries exactly one unambiguous amount.
 * Anything else — a one-time code, an offer, a declined purchase, a sentence in
 * a shape nobody has seen — returns `null` and is forgotten.
 */

const BANK_PACKAGES: Record<string, BankId> = {
  'com.todo1.mobile': 'bancolombia',
  'co.com.bancolombia.personas.superapp': 'bancolombia',
  'com.nequi.MobileApp': 'nequi',
  'com.davivienda.daviplataapp': 'daviplata',
  'com.davivienda.daviviendaapp': 'davivienda',
  'co.com.bbva.mb': 'bbva',
  'com.bancodebogota.bancamovil': 'bogota',
  'com.nu.production': 'nu',
};

/** How a bank signs its own text messages, most specific first. */
const BANK_NAMES: readonly [RegExp, BankId][] = [
  [/\bbancolombia\b/, 'bancolombia'],
  [/\bnequi\b/, 'nequi'],
  [/\bdaviplata\b/, 'daviplata'],
  [/\bdavivienda\b/, 'davivienda'],
  [/\bbbva\b/, 'bbva'],
  [/\bbanco de bogota\b/, 'bogota'],
  [/\bnu (colombia|financiera)\b/, 'nu'],
];

/** Apps that show text messages: there the sender is in the title, not the app. */
const MESSAGE_APPS = new Set([
  'com.google.android.apps.messaging',
  'com.samsung.android.messaging',
  'com.android.mms',
  'com.android.messaging',
  'com.miui.mms',
  'com.huawei.message',
  'com.oneplus.mms',
  'com.motorola.messaging',
]);

/** Conversations between people: «te pagué $20.000» there is talk, not a payment. */
const CHAT_APPS = new Set([
  'com.whatsapp',
  'com.whatsapp.w4b',
  'org.telegram.messenger',
  'org.thoughtcrime.securesms',
  'com.facebook.orca',
  'com.facebook.katana',
  'com.instagram.android',
  'com.discord',
  'com.Slack',
  'com.google.android.gm',
  'com.microsoft.office.outlook',
  'com.microsoft.teams',
  'com.twitter.android',
  'com.zhiliaoapp.musically',
]);

/** A text message from a company comes from a short number, never a person's. */
const SHORT_CODE = /^\+?\d{3,6}$/;

/** «Banco X: Compraste…»: the name a message opens with. */
const LEADING_NAME = /^\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ .&]{1,28}?)\s*:\s/;

/**
 * Words that mean no money moved, or that it came back. A declined purchase
 * reads almost exactly like an approved one, so these are checked first.
 */
const NOT_A_PAYMENT =
  /\b(rechazad[ao]|declinad[ao]|no (fue )?(exitos[ao]|aprobad[ao]|realizad[ao])|fallid[ao]|no pudimos|no se pudo|intento de|revers\w*|devolucion|reembolso|anulad[ao]|clave dinamica|codigo de (verificacion|seguridad|confirmacion)|tu codigo|codigo es|token|otp|no (lo |la )?compartas|preaprobad[ao]|te prestamos|aprovecha|descuento|oferta|solicitud de|te (estan )?cobrando|cobro pendiente|recordatorio|vence|proximo pago|pago minimo)\b/;

/**
 * An amount: after «$» or «COP», or bare when it is written the way money is,
 * with its thousands grouped («54,000.00»). Bancolombia leaves the sign out of
 * its QR payments. Dates, phone numbers and account endings never group.
 */
const AMOUNT =
  /(?:\$|\bcop)\s?(\d[\d.,]*)|(?<![\d.,*$])(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?)(?!\d)/g;

/** Same length as the input, accents and case removed: indexes stay aligned. */
function plain(text: string): string {
  let out = '';
  for (const char of text) {
    const base = char.normalize('NFD')[0] ?? char;
    out += char.length === 1 ? base.toLowerCase() : char;
  }
  return out;
}

/**
 * Reads the digits of an amount into the minor unit of `currency`, the person's
 * home currency (a notice is taken to speak in it).
 *
 * In pesos «38.900,00», «38,900.00», «38.900», «1.250.000» and «38900» are all
 * the same whole number: there is no minor unit, so the cents are dropped. In a
 * currency with cents they are kept: «38.50» is 3850, «1,234.50» and «1.234,50»
 * are 123450, «38» is 3800. A lone mark followed by exactly three digits groups
 * thousands in every currency («1.234» is one thousand…), never decimals.
 * Returns `null` when the digits could mean two different numbers.
 */
export function parseAmount(raw: string, currency: CurrencyCode = 'COP'): number | null {
  const exponent = MINOR_UNIT_EXPONENT[currency];
  const digits = raw.replace(/[.,]+$/, '');
  if (!/^\d[\d.,]*$/.test(digits)) return null;

  const lastDot = digits.lastIndexOf('.');
  const lastComma = digits.lastIndexOf(',');
  let whole = digits;
  let cents = '';

  if (lastDot !== -1 && lastComma !== -1) {
    // Both marks: the later one is the decimal mark, and it must close the number
    // with one or two digits.
    const decimalAt = Math.max(lastDot, lastComma);
    const decimals = digits.slice(decimalAt + 1);
    if (!/^\d{1,2}$/.test(decimals)) return null;
    whole = digits.slice(0, decimalAt);
    cents = decimals;
  } else if (lastDot !== -1 || lastComma !== -1) {
    const mark = lastDot !== -1 ? '.' : ',';
    const parts = digits.split(mark);
    const tail = parts[parts.length - 1] ?? '';
    const groupsOfThree = parts.slice(1).every((part) => part.length === 3);
    if (groupsOfThree) {
      whole = digits;
    } else if (parts.length === 2 && /^\d{1,2}$/.test(tail)) {
      // «12500,00»: one mark and cents after it.
      whole = parts[0] ?? '';
      cents = tail;
    } else {
      return null;
    }
  }

  const grouped = whole.split(/[.,]/);
  if (grouped.length > 1) {
    const [head = '', ...rest] = grouped;
    if (head.length === 0 || head.length > 3) return null;
    if (!rest.every((part) => part.length === 3)) return null;
  }
  // «38.5» is fifty cents; a currency without a minor unit has nowhere to put them.
  const minor = cents.padEnd(exponent, '0').slice(0, exponent);
  const value = Number(grouped.join('') + minor);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

type Shape = { kind: NoticeKind; verb: RegExp };

/**
 * Money coming in is checked before money going out: «Recibiste una
 * transferencia» contains «transferencia», and must never read as spending.
 */
const SHAPES: readonly Shape[] = [
  {
    kind: 'income',
    verb: /\b(recibiste|te enviaron|te llego|te llegaron|te consignaron|te transfirieron|abono|consignacion|recarga(ste)?)\b/,
  },
  { kind: 'withdrawal', verb: /\b(retiraste|retiro|sacaste)\b/ },
  {
    kind: 'transfer_out',
    verb: /\b(transferiste|enviaste|transferencia)\b/,
  },
  { kind: 'purchase', verb: /\b(compraste|compra)\b/ },
  { kind: 'payment', verb: /\b(pagaste|pago)\b/ },
];

/** Paying the person's own credit card: it reads «pagaste», and is not spending. */
const CARD_PAYMENT = /\bpag(aste|o)\b[^.]*\b(en|a) (la|tu) tarjeta de credito\b/;

/**
 * «Transferiste … por Boton Bancolombia a Wompi»: the bank calls it a transfer,
 * but it is a payment button on a shop's page.
 */
const PAYMENT_BUTTON = /\bpor (boton \w+|pse)\b/;

/** Where the name of the other side stops. */
const NAME_END =
  /(\s+(con (tu|la|su)|desde|el \d+|a las|por (pse|qr)|t\.?\s?(deb|cred)|tarjeta|fue|exitos|si tienes|inquietudes|consulta)\b|\s+\d{1,2}[:/]\d{2}|[.;!]\s|[.;!]$|\s\*+\d)/;

function tidyName(raw: string): string | null {
  let name = raw.replace(/\s+/g, ' ').trim();
  // «PAYU*NETFLIX», «DLO*RAPPI»: the processor goes, the shop stays.
  const star = name.lastIndexOf('*');
  if (star !== -1) {
    const after = name.slice(star + 1).trim();
    name = after.length >= 3 ? after : name.slice(0, star).trim();
  }
  // «Spotify P4A22E0D70»: the reference the processor tacks on is not the name.
  name = name.replace(/\s+(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6,}$/, '');
  name = name.replace(/^[\s\-:,]+|[\s\-:,.]+$/g, '');
  if (name.length < 2 || name.length > 40) return null;
  if (!/[a-zA-ZÀ-ÿ]/.test(name)) return null;
  // The bank shouts; nobody writes «RAPPI COLOMBIA» in their own notes.
  if (name === name.toUpperCase()) {
    name = name
      .toLowerCase()
      .replace(
        /(^|[\s\-/&])(\p{L})/gu,
        (_m, gap: string, letter: string) => gap + letter.toUpperCase(),
      );
  }
  return name;
}

function counterpartOf(
  original: string,
  flat: string,
  kind: NoticeKind,
  after: number,
): string | null {
  // A withdrawal names a cash machine and a card payment names the card:
  // neither is somebody the money went to.
  if (kind === 'withdrawal' || kind === 'card_payment') return null;
  const lead =
    kind === 'income'
      ? /\s(de|desde)\s+/g
      : kind === 'transfer_out'
        ? /\s(a|para)\s+(la cuenta\s+|la llave\s+)?/g
        : /\s(en|a)\s+(la cuenta\s+|la llave\s+)?/g;
  lead.lastIndex = after;
  // «a la llave 1193587605 desde tu cuenta a Juan Mejia»: the first «a» is not
  // always the one that names somebody, so every one gets a chance.
  for (let match = lead.exec(flat); match; match = lead.exec(flat)) {
    const start = match.index + match[0].length;
    const rest = flat.slice(start);
    const end = rest.search(NAME_END);
    const raw = original.slice(start, end === -1 ? start + rest.length : start + end);
    const first = plain(raw);
    if (
      /^((tu|su|nuestr[oa])\s|(la|el) (cuenta|llave|tarjeta|numero|celular|producto)\b)/.test(
        first,
      )
    )
      continue;
    // «a las 12:33» is the time, not somebody.
    if (/^(las?|el|los)$/.test(first.trim())) continue;
    const name = tidyName(raw);
    if (name) return name;
  }
  return null;
}

/** The digits of the product the money left from, never of where it went. */
function productHintOf(flat: string): string | null {
  const patterns = [
    /\bdesde (?:tu |la |el )?(?:cuenta|producto)\s*\*{0,2}\s?(\d{4})\b/,
    /\bt\.?\s?(?:deb|cred)\w*\.?\s*\*+\s?(\d{4})\b/,
    /\bcon tu tarjeta\s*\*+\s?(\d{4})\b/,
    /\*+\s?(\d{3,4})\b/,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(flat);
    if (match?.[1]) return match[1];
  }
  return null;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function localDay(epoch: number): string {
  const date = new Date(epoch);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The notice's own date when it is a real one near the day it arrived. */
function occurredOnOf(flat: string, postedAt: number): string {
  const posted = localDay(postedAt);
  const match = /\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/.exec(flat);
  if (!match) return posted;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = match[3]?.length === 2 ? 2000 + Number(match[3]) : Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getDate() !== day || date.getMonth() !== month - 1) return posted;
  const distance = (postedAt - date.getTime()) / 86_400_000;
  // A date from the future, or from over a week ago, is not this payment's.
  if (distance < -1 || distance > 8) return posted;
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function bankOf(
  notice: Pick<RawNotice, 'packageName' | 'title' | 'text'>,
): BankId | null {
  const byPackage = BANK_PACKAGES[notice.packageName];
  if (byPackage) return byPackage;
  const flat = plain(`${notice.title} ${notice.text}`);
  for (const [name, bank] of BANK_NAMES) {
    if (name.test(flat)) return bank;
  }
  return null;
}

/**
 * Who a notice from an unknown bank is from, or `undefined` when it cannot be
 * a company's notice at all: a chat, or a text message from a person.
 */
function senderOf(notice: RawNotice): string | null | undefined {
  if (CHAT_APPS.has(notice.packageName)) return undefined;
  const named = LEADING_NAME.exec(notice.text)?.[1]?.trim() ?? null;
  if (MESSAGE_APPS.has(notice.packageName)) {
    return SHORT_CODE.test(notice.title.trim()) ? named : undefined;
  }
  return named ?? notice.appName?.trim() ?? null;
}

/**
 * `currency` is the person's home currency: the amount comes back in its minor
 * unit. A notice in some other currency is not told apart here.
 */
export function parseNotice(
  notice: RawNotice,
  currency: CurrencyCode = 'COP',
): ParsedNotice | null {
  const bank = bankOf(notice);
  // Any bank may be read, by its wording alone; only people's chats and
  // personal messages are turned away before reading.
  const sender = bank ? null : senderOf(notice);
  if (sender === undefined) return null;
  // The one format read from real messages and pinned case by case.
  const confidence =
    bank === 'bancolombia' && MESSAGE_APPS.has(notice.packageName) ? 'known' : 'generic';

  const original = `${notice.title}. ${notice.text}`.replace(/\s+/g, ' ');
  const flat = plain(original);
  if (NOT_A_PAYMENT.test(flat)) return null;

  // Exactly one amount: «Compraste $38.900, tu saldo es $1.200.000» could be
  // read two ways, and one of them is very wrong.
  const amounts = [...flat.matchAll(AMOUNT)];
  if (amounts.length !== 1) return null;
  const found = amounts[0];
  const amount = found ? parseAmount(found[1] ?? found[2] ?? '', currency) : null;
  if (amount === null || found === undefined) return null;

  const amountAt = found.index ?? 0;
  // The verb speaks about this amount only if they sit in the same sentence:
  // a title that says «Compra rechazada» must not lend its verb to the text.
  const masked = flat.replace(AMOUNT, (whole) => 'x'.repeat(whole.length));
  const breaks = [...masked.matchAll(/[.!?]\s/g)].map((match) => (match.index ?? 0) + 2);
  const from = breaks.filter((at) => at <= amountAt).pop() ?? 0;
  const to = breaks.find((at) => at > amountAt) ?? flat.length;
  const sentence = flat.slice(from, to);

  const found0 = SHAPES.find((candidate) => candidate.verb.test(sentence));
  if (!found0) return null;
  const outgoing = found0.kind !== 'income';
  const shape: Shape =
    outgoing && CARD_PAYMENT.test(sentence)
      ? { kind: 'card_payment', verb: found0.verb }
      : found0.kind === 'transfer_out' && PAYMENT_BUTTON.test(sentence)
        ? { kind: 'payment', verb: found0.verb }
        : found0;

  const card = /\btarjeta de credito\s*\*+\s?(\d{4})\b/.exec(flat);

  return {
    bank,
    sender,
    confidence,
    kind: shape.kind,
    amount,
    counterpart: counterpartOf(original, flat, shape.kind, amountAt + found[0].length),
    productHint: productHintOf(
      shape.kind === 'card_payment'
        ? flat.replace(/tarjeta de credito\s*\*+\s?\d{4}/, '')
        : flat,
    ),
    cardHint: shape.kind === 'card_payment' ? (card?.[1] ?? null) : null,
    occurredOn: occurredOnOf(flat, notice.postedAt),
  };
}
