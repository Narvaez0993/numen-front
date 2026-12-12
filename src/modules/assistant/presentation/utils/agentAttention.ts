import type { AgentOutput } from '../../domain/types/AgentFeed';

/**
 * What Home's notice announces, in place of the hero's sentence: the newest
 * output nobody opened or dismissed, Corte first. One slot on purpose — two
 * notices at once would split the same excitement, and the Corte is the month's
 * event while the week is its Monday follow-up (it gets the slot as soon as the
 * Corte is watched).
 *
 * Opening it is the usual exit; its × is the other, for good. Either way the
 * Resúmenes ring in the header is the door that stays.
 */
export function selectAnnouncement(outputs: AgentOutput[]): AgentOutput | null {
  const unread = outputs.filter((o) => o.readAt === null && o.dismissedAt === null);
  const newestFirst = [...unread].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    newestFirst.find((o) => o.kind === 'monthly_summary') ??
    newestFirst.find((o) => o.kind === 'weekly_review') ??
    null
  );
}
