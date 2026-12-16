/** One line of the notices sheet. `id` is stable, so «seen» survives a restart. */
export type Notice =
  | { id: string; kind: 'payments'; count: number; names: string[] }
  | { id: string; kind: 'cap_over' | 'cap_fast'; name: string; day: string }
  | { id: string; kind: 'charge'; name: string; chargeOn: string; day: string }
  | {
      id: string;
      kind: 'summary';
      outputKind: 'monthly_summary' | 'weekly_review';
      outputId: string;
      day: string;
    };

export type NoticeInput = {
  today: string;
  payments: { name: string }[];
  caps: { name: string; tone: 'over' | 'fast' | 'ok' }[];
  charges: { subscriptionId: string; name: string; chargeOn: string }[];
  summaries: { id: string; kind: 'monthly_summary' | 'weekly_review'; day: string }[];
};

const nextDay = (iso: string) => {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + 1));
  return date.toISOString().slice(0, 10);
};

/**
 * What is worth telling the person today, most urgent first: money the app read
 * and nobody checked, then caps, then what is about to be charged, then news.
 */
export function buildNotices(input: NoticeInput): Notice[] {
  const { today } = input;
  const month = today.slice(0, 7);
  const tomorrow = nextDay(today);
  const notices: Notice[] = [];

  if (input.payments.length > 0) {
    notices.push({
      id: 'payments',
      kind: 'payments',
      count: input.payments.length,
      names: input.payments
        .map((payment) => payment.name)
        .filter((name) => name.length > 0),
    });
  }
  for (const cap of input.caps) {
    if (cap.tone === 'ok') continue;
    const kind = cap.tone === 'over' ? 'cap_over' : 'cap_fast';
    notices.push({
      id: `${kind}:${cap.name}:${month}`,
      kind,
      name: cap.name,
      day: today,
    });
  }
  for (const charge of input.charges) {
    if (charge.chargeOn !== today && charge.chargeOn !== tomorrow) continue;
    notices.push({
      id: `charge:${charge.subscriptionId}:${charge.chargeOn}`,
      kind: 'charge',
      name: charge.name,
      chargeOn: charge.chargeOn,
      day: today,
    });
  }
  for (const summary of input.summaries) {
    notices.push({
      id: `summary:${summary.id}`,
      kind: 'summary',
      outputKind: summary.kind,
      outputId: summary.id,
      day: summary.day,
    });
  }
  return notices;
}

/** The bell's number: payments always count, the rest until they are seen. */
export function unreadCount(notices: readonly Notice[], seen: readonly string[]): number {
  return notices.reduce((total, notice) => {
    if (notice.kind === 'payments') return total + notice.count;
    return seen.includes(notice.id) ? total : total + 1;
  }, 0);
}
