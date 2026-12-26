import { AxiosInstance } from 'axios';

import {
  type AgentFeed,
  type AgentOutput,
  type AgentPlay,
  type FeedInsight,
  isWeekSlideType,
  type Slide,
} from '../../domain/types/AgentFeed';
import type { AssistantRepository } from '../../application/ports/AssistantRepository';
import type {
  ActionDraft,
  ActionDraftOverrides,
  ActionDraftRow,
  AssistantBlock,
  AssistantUsage,
  CaptureSource,
  ChatHistory,
  ChatMessage,
  ChatTurn,
  ConfirmedDebtDraft,
  ConfirmedDraft,
  DebtDraft,
  DebtDraftOverrides,
  DraftOverrides,
  MovementDraft,
  ParseOutcome,
} from '../../domain/types/Assistant';
import { mapActionApiError, mapApiError } from '../mappers/mapApiError';

/** A model turn takes seconds, not the client's global 15 s worst case. */
const CHAT_TIMEOUT_MS = 60_000;

type DraftResponse = {
  id: string;
  type: 'expense' | 'income' | 'transfer';
  description: string;
  amount: number;
  currency: string;
  source_type: 'account' | 'credit_card' | null;
  source_id: string | null;
  destination_type: 'account' | 'credit_card' | null;
  destination_id: string | null;
  category_id: string | null;
  occurred_on: string;
  status: 'pending' | 'confirmed' | 'discarded';
  movement_id: string | null;
};

type BlockResponse =
  | { type: 'text'; text: string }
  | {
      type: 'stat';
      label: string;
      value: string;
      amount: number | null;
      pct: number | null;
    }
  | {
      type: 'chart';
      kind: 'bars' | 'line';
      title: string;
      points: { label: string; value: number }[];
    }
  | { type: 'navigate'; label: string; route: string }
  | { type: 'draft'; draft: DraftResponse }
  | { type: 'debt_draft'; debt_draft: DebtDraftResponse }
  | { type: 'action_draft'; action_draft: ActionDraftResponse };

export type ActionDraftResponse = {
  id: string;
  entity: string;
  action: string;
  target_id: string | null;
  title: string;
  subtitle: string | null;
  rows: ActionDraftRow[];
  missing: string[];
  status: MovementDraft['status'];
  result_id: string | null;
  currency: string;
};

type DebtDraftResponse = {
  id: string;
  kind: DebtDraft['kind'];
  target_debt_id: string | null;
  direction: 'incoming' | 'outgoing';
  counterparty_id: string | null;
  counterparty_name: string;
  amount: number;
  currency: string;
  account_id: string | null;
  due_on: string | null;
  note: string | null;
  status: MovementDraft['status'];
  debt_id: string | null;
};

type ChatMessageResponse = {
  id: string;
  role: 'user' | 'assistant';
  blocks: BlockResponse[];
  created_at: string;
};

type UsageResponse = {
  registrations: { used: number; limit: number };
  messages: { used: number; limit: number; grace: number };
};

type ChatTurnResponse = {
  message: ChatMessageResponse;
  usage: UsageResponse;
};

type HistoryResponse = {
  messages: ChatMessageResponse[];
  next_before: string | null;
};

type ConfirmResponse = {
  draft: DraftResponse;
  movement_id: string;
};

type ConfirmDebtResponse = {
  draft: DebtDraftResponse;
  debt_id: string;
  movement_id: string | null;
};

type InsightResponse =
  | {
      kind: 'cap_alert';
      key: string;
      scope: 'global' | 'category';
      category_id: string | null;
      category_name: string | null;
      used: number;
      target: number;
      spent: number;
      over: number | null;
    }
  | {
      kind: 'upcoming_charge';
      key: string;
      subscription_id: string;
      name: string;
      amount: number;
      due_on: string;
      charge_id: string | null;
    }
  | { kind: 'uncategorized'; key: string; count: number; spent: number };

/** The Corte's stories on the wire — contract v2, snake_case. */
type SlideResponse =
  | {
      type: 'month_line';
      id: string;
      months: { period: string; total: number; daily: number[]; avg_per_day: number }[];
      deltas: { period: string; pct: number }[];
      text: string;
    }
  | {
      type: 'income_vs_spend';
      id: string;
      income: number;
      expense: number;
      left: number;
      left_pct: number;
      previous_left_pct: number | null;
      text: string;
    }
  | {
      type: 'categories';
      id: string;
      items: {
        category_id: string;
        name: string;
        icon: string | null;
        amount: number;
        avg_3m: number | null;
        delta_pct: number | null;
      }[];
      text: string;
    }
  | {
      type: 'small_purchases';
      id: string;
      threshold: number;
      count: number;
      total: number;
      days_equiv: number;
      groups: { name: string; count: number; total: number }[];
      top_repeated: { label: string; count: number; total: number } | null;
      text: string;
    }
  | {
      type: 'weekdays';
      id: string;
      avg: number[];
      top_day: number;
      low_day: number;
      ratio: number | null;
      text: string;
    }
  | {
      type: 'caps';
      id: string;
      items: {
        name: string;
        scope: 'category' | 'pocket' | 'account';
        target: number;
        spent: number;
        held: boolean;
        over_by: number;
      }[];
      text: string;
    }
  | {
      type: 'fixed_charges';
      id: string;
      monthly_total: number;
      yearly_total: number;
      pct_of_spend: number;
      items: { name: string; amount: number; is_new: boolean }[];
      text: string;
    }
  | {
      type: 'mode';
      id: string;
      key: string;
      traits: { key: string; value: number; text: string }[];
      text: string;
    }
  | {
      type: 'next_month';
      id: string;
      committed_total: number;
      items: { name: string; amount: number; due_on: string | null }[];
      play_id: string | null;
      text: string;
    }
  | {
      type: 'share';
      id: string;
      mode_key: string | null;
      headline_pct: number | null;
      top3: { name: string; pct: number }[];
      small_count: number;
      top_day: number | null;
      text: string;
    }
  // «Tu semana» — the weekly review's six stories.
  | {
      type: 'week_cover';
      id: string;
      total: number;
      normal: number | null;
      delta_pct: number | null;
      text: string;
    }
  | {
      type: 'week_days';
      id: string;
      by_day: number[];
      top_day: number;
      top_pct: number;
      top_movement: { label: string; amount: number; more: number } | null;
      without_top: number | null;
      text: string;
    }
  | {
      type: 'week_categories';
      id: string;
      items: {
        category_id: string | null;
        name: string;
        icon: string | null;
        amount: number;
        count: number;
        pct: number;
      }[];
      small_count: number;
      small_total: number;
      text: string;
    }
  | {
      type: 'week_caps';
      id: string;
      items: {
        name: string;
        scope: 'category' | 'pocket' | 'account';
        target: number;
        spent: number;
        runs_out_on: string | null;
        per_day: number | null;
        one_off: boolean;
      }[];
      text: string;
    }
  | {
      type: 'upcoming';
      id: string;
      items: { name: string; amount: number; due_on: string }[];
      free_balance: number;
      per_day: number;
      until: string;
      text: string;
    }
  | {
      type: 'week_play';
      id: string;
      previous: {
        text: string;
        status: 'proposed' | 'applying' | 'applied' | 'failed';
      } | null;
      play_id: string | null;
      text: string;
    };

type PlayLifecycleResponse = {
  id: string;
  text: string;
  status: 'proposed' | 'applying' | 'applied' | 'failed';
  result_id: string | null;
  failure_code: string | null;
};

type PlayResponse = PlayLifecycleResponse &
  (
    | {
        action: 'set_category_cap';
        category_id: string;
        category_name: string;
        target: number;
        linked_goal_id: string | null;
      }
    | {
        action: 'raise_category_cap';
        budget_id: string;
        category_id: string;
        category_name: string;
        current_target: number;
        target: number;
      }
    | { action: 'set_month_cap'; target: number }
    | { action: 'contribute_goal'; goal_id: string; goal_name: string; amount: number }
    | { action: 'treat'; amount: number }
  );

export type AgentOutputResponse = {
  id: string;
  kind: 'monthly_summary' | 'weekly_review';
  period: string;
  /** Both kinds travel as `{ version: 2, slides }` — the Corte's ten stories or
   *  the week's six. Anything older carries no stories. */
  payload: {
    version?: number;
    slides?: { type: string }[];
  };
  plays: PlayResponse[];
  created_at: string;
  read_at: string | null;
  dismissed_at: string | null;
};

type FeedResponse = {
  insights: InsightResponse[];
  outputs: AgentOutputResponse[];
  unseen_count: number;
};

type ParseResponse = {
  drafts: DraftResponse[];
  debt_drafts: DebtDraftResponse[];
  action_drafts?: ActionDraftResponse[];
  clarification: string | null;
  notice: string | null;
  usage: UsageResponse;
};

export class HttpAssistantRepository implements AssistantRepository {
  constructor(private readonly http: AxiosInstance) {}

  async sendMessage(
    text: string,
    today: string,
    clientMessageId: string,
  ): Promise<ChatTurn> {
    try {
      const { data } = await this.http.post<ChatTurnResponse>(
        '/assistant/chat',
        { text, client_message_id: clientMessageId },
        { params: { today }, timeout: CHAT_TIMEOUT_MS },
      );
      return { message: toMessage(data.message), usage: toUsage(data.usage) };
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async getHistory(limit?: number, before?: string): Promise<ChatHistory> {
    try {
      const { data } = await this.http.get<HistoryResponse>('/assistant/chat/history', {
        params: { limit, before },
      });
      return {
        messages: data.messages.map(toMessage),
        nextBefore: data.next_before,
      };
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async parseCapture(
    text: string,
    source: CaptureSource,
    today: string,
  ): Promise<ParseOutcome> {
    try {
      const { data } = await this.http.post<ParseResponse>(
        '/assistant/parse',
        { text, source },
        { params: { today }, timeout: CHAT_TIMEOUT_MS },
      );
      return {
        drafts: data.drafts.map(toDraft),
        debtDrafts: (data.debt_drafts ?? []).map(toDebtDraft),
        actionDrafts: (data.action_drafts ?? []).map(toActionDraft),
        clarification: data.clarification,
        notice: data.notice ?? null,
        usage: toUsage(data.usage),
      };
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async getFeed(today: string): Promise<AgentFeed> {
    try {
      const { data } = await this.http.get<FeedResponse>('/assistant/feed', {
        params: { today },
      });
      return {
        insights: data.insights.map(toInsight),
        outputs: data.outputs.map(toOutput),
        unseenCount: data.unseen_count,
      };
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async dismissInsight(key: string): Promise<void> {
    try {
      await this.http.post('/assistant/insights/dismiss', { key });
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async listOutputs(
    kind: 'monthly_summary' | 'weekly_review',
    limit?: number,
  ): Promise<AgentOutput[]> {
    try {
      const { data } = await this.http.get<{ outputs: AgentOutputResponse[] }>(
        '/assistant/outputs',
        { params: { kind, limit } },
      );
      return data.outputs.map(toOutput);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async getOutput(outputId: string): Promise<AgentOutput> {
    try {
      const { data } = await this.http.get<AgentOutputResponse>(
        `/assistant/outputs/${outputId}`,
      );
      return toOutput(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async markOutputRead(outputId: string): Promise<AgentOutput> {
    try {
      const { data } = await this.http.post<AgentOutputResponse>(
        `/assistant/outputs/${outputId}/read`,
        {},
      );
      return toOutput(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async applyPlay(
    outputId: string,
    playId: string,
    accountId: string | null,
    today: string,
  ): Promise<AgentOutput> {
    try {
      const { data } = await this.http.post<AgentOutputResponse>(
        `/assistant/outputs/${outputId}/plays/${playId}/apply`,
        accountId !== null ? { account_id: accountId } : {},
        { params: { today } },
      );
      return toOutput(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async dismissOutput(outputId: string): Promise<AgentOutput> {
    try {
      const { data } = await this.http.post<AgentOutputResponse>(
        `/assistant/outputs/${outputId}/dismiss`,
        {},
      );
      return toOutput(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async getUsage(today: string): Promise<AssistantUsage> {
    try {
      const { data } = await this.http.get<UsageResponse>('/assistant/usage', {
        params: { today },
      });
      return toUsage(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async confirmDraft(
    draftId: string,
    overrides: DraftOverrides,
    today: string,
  ): Promise<ConfirmedDraft> {
    try {
      const body: Record<string, unknown> = {};
      if (overrides.type !== undefined) body.type = overrides.type;
      if (overrides.description !== undefined) body.description = overrides.description;
      if (overrides.amount !== undefined) body.amount = overrides.amount;
      if (overrides.sourceType !== undefined) body.source_type = overrides.sourceType;
      if (overrides.sourceId !== undefined) body.source_id = overrides.sourceId;
      if (overrides.destinationType !== undefined)
        body.destination_type = overrides.destinationType;
      if (overrides.destinationId !== undefined)
        body.destination_id = overrides.destinationId;
      // `null` clears the category on the server; absent keeps the staged one.
      if (overrides.categoryId !== undefined) body.category_id = overrides.categoryId;
      if (overrides.occurredOn !== undefined) body.occurred_on = overrides.occurredOn;
      const { data } = await this.http.post<ConfirmResponse>(
        `/assistant/drafts/${draftId}/confirm`,
        body,
        { params: { today } },
      );
      return { draft: toDraft(data.draft), movementId: data.movement_id };
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async discardDraft(draftId: string): Promise<MovementDraft> {
    try {
      const { data } = await this.http.post<{ draft: DraftResponse }>(
        `/assistant/drafts/${draftId}/discard`,
        {},
      );
      return toDraft(data.draft);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async confirmDebtDraft(
    draftId: string,
    overrides: DebtDraftOverrides,
    today: string,
  ): Promise<ConfirmedDebtDraft> {
    try {
      const body: Record<string, unknown> = {};
      if (overrides.targetDebtId !== undefined)
        body.target_debt_id = overrides.targetDebtId;
      if (overrides.direction !== undefined) body.direction = overrides.direction;
      if (overrides.counterpartyId !== undefined)
        body.counterparty_id = overrides.counterpartyId;
      if (overrides.counterpartyName !== undefined)
        body.counterparty_name = overrides.counterpartyName;
      if (overrides.amount !== undefined) body.amount = overrides.amount;
      // `null` says "no money moved" on the server; absent keeps the staged one.
      if (overrides.accountId !== undefined) body.account_id = overrides.accountId;
      if (overrides.dueOn !== undefined) body.due_on = overrides.dueOn;
      if (overrides.note !== undefined) body.note = overrides.note;
      const { data } = await this.http.post<ConfirmDebtResponse>(
        `/assistant/debt-drafts/${draftId}/confirm`,
        body,
        { params: { today } },
      );
      return {
        draft: toDebtDraft(data.draft),
        debtId: data.debt_id,
        movementId: data.movement_id ?? null,
      };
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async discardDebtDraft(draftId: string): Promise<DebtDraft> {
    try {
      const { data } = await this.http.post<{ draft: DebtDraftResponse }>(
        `/assistant/debt-drafts/${draftId}/discard`,
        {},
      );
      return toDebtDraft(data.draft);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async confirmActionDraft(
    draftId: string,
    overrides: ActionDraftOverrides,
    today: string,
  ): Promise<ActionDraft> {
    try {
      const { data } = await this.http.post<{ draft: ActionDraftResponse }>(
        `/assistant/action-drafts/${draftId}/confirm`,
        Object.keys(overrides).length > 0 ? { overrides } : {},
        { params: { today } },
      );
      return toActionDraft(data.draft);
    } catch (error) {
      throw mapActionApiError(error);
    }
  }

  async discardActionDraft(draftId: string): Promise<ActionDraft> {
    try {
      const { data } = await this.http.post<{ draft: ActionDraftResponse }>(
        `/assistant/action-drafts/${draftId}/discard`,
        {},
      );
      return toActionDraft(data.draft);
    } catch (error) {
      throw mapApiError(error);
    }
  }
}

function toMessage(response: ChatMessageResponse): ChatMessage {
  return {
    id: response.id,
    role: response.role,
    blocks: response.blocks.map(toBlock),
    createdAt: response.created_at,
  };
}

function toBlock(block: BlockResponse): AssistantBlock {
  switch (block.type) {
    case 'chart':
      return {
        type: 'chart',
        kind: block.kind,
        title: block.title,
        points: block.points.map((p) => ({ label: p.label, v: p.value })),
      };
    case 'draft':
      return { type: 'draft', draft: toDraft(block.draft) };
    case 'debt_draft':
      return { type: 'debt_draft', debtDraft: toDebtDraft(block.debt_draft) };
    case 'action_draft':
      return { type: 'action_draft', actionDraft: toActionDraft(block.action_draft) };
    default:
      return block;
  }
}

export function toActionDraft(draft: ActionDraftResponse): ActionDraft {
  return {
    id: draft.id,
    entity: draft.entity,
    action: draft.action,
    targetId: draft.target_id,
    title: draft.title ?? '',
    subtitle: draft.subtitle ?? null,
    rows: (draft.rows ?? []).map((row) => ({
      field: row.field,
      before: row.before ?? null,
      after: row.after ?? null,
      format: row.format,
    })),
    missing: draft.missing ?? [],
    status: draft.status,
    resultId: draft.result_id ?? null,
    currency: draft.currency,
  };
}

function toDebtDraft(draft: DebtDraftResponse): DebtDraft {
  return {
    id: draft.id,
    kind: draft.kind,
    targetDebtId: draft.target_debt_id,
    direction: draft.direction,
    counterpartyId: draft.counterparty_id,
    counterpartyName: draft.counterparty_name,
    amount: draft.amount,
    currency: draft.currency,
    accountId: draft.account_id,
    dueOn: draft.due_on,
    note: draft.note,
    status: draft.status,
    debtId: draft.debt_id,
  };
}

function toDraft(draft: DraftResponse): MovementDraft {
  return {
    id: draft.id,
    type: draft.type,
    description: draft.description,
    amount: draft.amount,
    currency: draft.currency,
    sourceType: draft.source_type,
    sourceId: draft.source_id,
    destinationType: draft.destination_type,
    destinationId: draft.destination_id,
    categoryId: draft.category_id,
    occurredOn: draft.occurred_on,
    status: draft.status,
    movementId: draft.movement_id,
  };
}

function toInsight(insight: InsightResponse): FeedInsight {
  switch (insight.kind) {
    case 'cap_alert':
      return {
        kind: 'cap_alert',
        key: insight.key,
        scope: insight.scope,
        categoryId: insight.category_id,
        categoryName: insight.category_name,
        used: insight.used,
        target: insight.target,
        spent: insight.spent,
        over: insight.over,
      };
    case 'upcoming_charge':
      return {
        kind: 'upcoming_charge',
        key: insight.key,
        subscriptionId: insight.subscription_id,
        name: insight.name,
        amount: insight.amount,
        dueOn: insight.due_on,
        chargeId: insight.charge_id,
      };
    case 'uncategorized':
      return {
        kind: 'uncategorized',
        key: insight.key,
        count: insight.count,
        spent: insight.spent,
      };
  }
}

/**
 * One story, snake_case → camelCase. A type this client does not know (a newer
 * server, or a v1 leftover) maps to `null` and is dropped: a story the player
 * cannot draw is better skipped than shown blank.
 */
function toSlide(raw: { type: string }): Slide | null {
  const slide = raw as SlideResponse;
  switch (slide.type) {
    case 'month_line':
      return {
        type: 'month_line',
        id: slide.id,
        months: slide.months.map((m) => ({
          period: m.period,
          total: m.total,
          daily: m.daily,
          avgPerDay: m.avg_per_day,
        })),
        deltas: slide.deltas.map((d) => ({ period: d.period, pct: d.pct })),
        text: slide.text,
      };
    case 'income_vs_spend':
      return {
        type: 'income_vs_spend',
        id: slide.id,
        income: slide.income,
        expense: slide.expense,
        left: slide.left,
        leftPct: slide.left_pct,
        previousLeftPct: slide.previous_left_pct ?? null,
        text: slide.text,
      };
    case 'categories':
      return {
        type: 'categories',
        id: slide.id,
        items: slide.items.map((item) => ({
          categoryId: item.category_id,
          name: item.name,
          icon: item.icon ?? null,
          amount: item.amount,
          avg3m: item.avg_3m ?? null,
          deltaPct: item.delta_pct ?? null,
        })),
        text: slide.text,
      };
    case 'small_purchases':
      return {
        type: 'small_purchases',
        id: slide.id,
        threshold: slide.threshold,
        count: slide.count,
        total: slide.total,
        daysEquiv: slide.days_equiv,
        groups: slide.groups.map((g) => ({
          name: g.name,
          count: g.count,
          total: g.total,
        })),
        topRepeated: slide.top_repeated
          ? {
              label: slide.top_repeated.label,
              count: slide.top_repeated.count,
              total: slide.top_repeated.total,
            }
          : null,
        text: slide.text,
      };
    case 'weekdays':
      return {
        type: 'weekdays',
        id: slide.id,
        avg: slide.avg,
        topDay: slide.top_day,
        lowDay: slide.low_day,
        ratio: slide.ratio ?? null,
        text: slide.text,
      };
    case 'caps':
      return {
        type: 'caps',
        id: slide.id,
        items: slide.items.map((item) => ({
          name: item.name,
          scope: item.scope,
          target: item.target,
          spent: item.spent,
          held: item.held,
          overBy: item.over_by ?? 0,
        })),
        text: slide.text,
      };
    case 'fixed_charges':
      return {
        type: 'fixed_charges',
        id: slide.id,
        monthlyTotal: slide.monthly_total,
        yearlyTotal: slide.yearly_total,
        pctOfSpend: slide.pct_of_spend,
        items: slide.items.map((item) => ({
          name: item.name,
          amount: item.amount,
          isNew: item.is_new,
        })),
        text: slide.text,
      };
    case 'mode':
      return {
        type: 'mode',
        id: slide.id,
        key: slide.key,
        traits: slide.traits.map((trait) => ({
          key: trait.key,
          value: trait.value,
          text: trait.text,
        })),
        text: slide.text,
      };
    case 'next_month':
      return {
        type: 'next_month',
        id: slide.id,
        committedTotal: slide.committed_total,
        items: slide.items.map((item) => ({
          name: item.name,
          amount: item.amount,
          dueOn: item.due_on ?? null,
        })),
        playId: slide.play_id ?? null,
        text: slide.text,
      };
    case 'share':
      return {
        type: 'share',
        id: slide.id,
        modeKey: slide.mode_key ?? null,
        headlinePct: slide.headline_pct ?? null,
        top3: slide.top3.map((top) => ({ name: top.name, pct: top.pct })),
        smallCount: slide.small_count ?? 0,
        topDay: slide.top_day ?? null,
        text: slide.text,
      };
    case 'week_cover':
      return {
        type: 'week_cover',
        id: slide.id,
        total: slide.total,
        normal: slide.normal ?? null,
        deltaPct: slide.delta_pct ?? null,
        text: slide.text,
      };
    case 'week_days':
      return {
        type: 'week_days',
        id: slide.id,
        byDay: slide.by_day,
        topDay: slide.top_day,
        topPct: slide.top_pct,
        topMovement: slide.top_movement
          ? {
              label: slide.top_movement.label,
              amount: slide.top_movement.amount,
              more: slide.top_movement.more ?? 0,
            }
          : null,
        withoutTop: slide.without_top ?? null,
        text: slide.text,
      };
    case 'week_categories':
      return {
        type: 'week_categories',
        id: slide.id,
        items: slide.items.map((item) => ({
          categoryId: item.category_id ?? null,
          name: item.name,
          icon: item.icon ?? null,
          amount: item.amount,
          count: item.count,
          pct: item.pct,
        })),
        smallCount: slide.small_count ?? 0,
        smallTotal: slide.small_total ?? 0,
        text: slide.text,
      };
    case 'week_caps':
      return {
        type: 'week_caps',
        id: slide.id,
        items: slide.items.map((item) => ({
          name: item.name,
          scope: item.scope,
          target: item.target,
          spent: item.spent,
          runsOutOn: item.runs_out_on ?? null,
          perDay: item.per_day ?? null,
          oneOff: item.one_off ?? false,
        })),
        text: slide.text,
      };
    case 'upcoming':
      return {
        type: 'upcoming',
        id: slide.id,
        items: slide.items.map((item) => ({
          name: item.name,
          amount: item.amount,
          dueOn: item.due_on,
        })),
        freeBalance: slide.free_balance,
        perDay: slide.per_day,
        until: slide.until,
        text: slide.text,
      };
    case 'week_play':
      return {
        type: 'week_play',
        id: slide.id,
        previous: slide.previous
          ? { text: slide.previous.text, status: slide.previous.status }
          : null,
        playId: slide.play_id ?? null,
        text: slide.text,
      };
    default:
      return null;
  }
}

/**
 * Only a v2 payload has stories — a Corte's or a week's; a v1 payload (none exist
 * in production) has none. A story of the other kind's family is dropped too: a
 * Corte draws the Corte's ten, a week the week's six.
 */
function toSlides(output: AgentOutputResponse): Slide[] {
  if (output.payload.version !== 2) return [];
  const weekly = output.kind === 'weekly_review';
  return (output.payload.slides ?? [])
    .filter((raw) => isWeekSlideType(raw.type) === weekly)
    .map(toSlide)
    .filter((slide): slide is Slide => slide !== null);
}

function toPlay(play: PlayResponse): AgentPlay {
  const base = {
    id: play.id,
    text: play.text,
    status: play.status,
    resultId: play.result_id,
    failureCode: play.failure_code,
  };
  switch (play.action) {
    case 'set_category_cap':
      return {
        ...base,
        action: 'set_category_cap',
        categoryId: play.category_id,
        categoryName: play.category_name,
        target: play.target,
        linkedGoalId: play.linked_goal_id,
      };
    case 'raise_category_cap':
      return {
        ...base,
        action: 'raise_category_cap',
        budgetId: play.budget_id,
        categoryId: play.category_id,
        categoryName: play.category_name,
        currentTarget: play.current_target,
        target: play.target,
      };
    case 'set_month_cap':
      return { ...base, action: 'set_month_cap', target: play.target };
    case 'contribute_goal':
      return {
        ...base,
        action: 'contribute_goal',
        goalId: play.goal_id,
        goalName: play.goal_name,
        amount: play.amount,
      };
    case 'treat':
      return { ...base, action: 'treat', amount: play.amount };
  }
}

/** The wire output → the domain's. Exported for the fixtures the tests share. */
export function toOutput(output: AgentOutputResponse): AgentOutput {
  return {
    id: output.id,
    kind: output.kind,
    period: output.period,
    slides: toSlides(output),
    plays: output.plays.map(toPlay),
    createdAt: output.created_at,
    readAt: output.read_at,
    dismissedAt: output.dismissed_at,
  };
}

function toUsage(usage: UsageResponse): AssistantUsage {
  return {
    registrations: { used: usage.registrations.used, limit: usage.registrations.limit },
    messages: {
      used: usage.messages.used,
      limit: usage.messages.limit,
      grace: usage.messages.grace,
    },
  };
}
