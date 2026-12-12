/** Pure cache surgery for the agent feed — a dismissal never refetches. */

import type { AgentFeed, AgentOutput } from '../../domain/types/AgentFeed';

const EMPTY: AgentFeed = { insights: [], outputs: [], unseenCount: 0 };

export function removeInsight(feed: AgentFeed | undefined, key: string): AgentFeed {
  const base = feed ?? EMPTY;
  return { ...base, insights: base.insights.filter((insight) => insight.key !== key) };
}

/**
 * Dismissing an output hides Home's notice — and only that. It stays in the
 * feed, flagged, so the Resúmenes ring keeps it as unseen until it is OPENED:
 * the × says «not here», not «I saw it». The shelf never loses it either.
 */
export function markDismissed(
  feed: AgentFeed | undefined,
  outputId: string,
  at: string,
): AgentFeed {
  const base = feed ?? EMPTY;
  return {
    ...base,
    outputs: base.outputs.map((output) =>
      output.id === outputId && output.dismissedAt === null
        ? { ...output, dismissedAt: at }
        : output,
    ),
  };
}

/** The server echoed a fresher output (read, applied) — swap it in place. */
export function replaceOutput(
  feed: AgentFeed | undefined,
  output: AgentOutput,
): AgentFeed {
  const base = feed ?? EMPTY;
  const outputs = base.outputs.map((o) => (o.id === output.id ? output : o));
  return {
    ...base,
    outputs,
    unseenCount: outputs.filter((o) => o.readAt === null).length,
  };
}

/** Same swap for the shelf's list cache. */
export function replaceInList(
  list: AgentOutput[] | undefined,
  output: AgentOutput,
): AgentOutput[] {
  return (list ?? []).map((o) => (o.id === output.id ? output : o));
}
