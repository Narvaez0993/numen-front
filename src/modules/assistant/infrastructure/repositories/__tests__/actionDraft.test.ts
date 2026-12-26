/**
 * The action draft on the wire: snake_case in, the domain shape out, and the
 * card's answers sent back under the same field keys the draft listed.
 */
import axios, { type AxiosInstance } from 'axios';

import { ActionDraftRejectedError, DraftNotPendingError } from '../../../domain';
import { HttpAssistantRepository } from '../HttpAssistantRepository';

const http = { get: jest.fn(), post: jest.fn() };
const repository = new HttpAssistantRepository(http as unknown as AxiosInstance);

const wire = (over: Record<string, unknown> = {}) => ({
  id: 'ad-1',
  entity: 'subscription',
  action: 'create',
  target_id: null,
  title: 'Internet',
  subtitle: null,
  rows: [
    { field: 'first_charge_on', before: null, after: '2027-01-10', format: 'date' },
    { field: 'frequency', before: null, after: 'monthly', format: 'choice' },
  ],
  missing: ['source_id'],
  status: 'pending',
  result_id: null,
  currency: 'COP',
  ...over,
});

const usage = {
  registrations: { used: 1, limit: 60 },
  messages: { used: 1, limit: 30, grace: 5 },
};

const refusal = (status: number, code: string) =>
  Object.assign(new axios.AxiosError('refused'), {
    response: { status, data: { code, message: 'no' } },
  });

beforeEach(() => jest.clearAllMocks());

describe('HttpAssistantRepository · action drafts', () => {
  it('maps a chat block to the domain draft', async () => {
    http.post.mockResolvedValue({
      data: {
        message: {
          id: 'm-1',
          role: 'assistant',
          blocks: [{ type: 'action_draft', action_draft: wire() }],
          created_at: '2026-12-17T10:00:00Z',
        },
        usage,
      },
    });

    const turn = await repository.sendMessage(
      'recuérdame el internet',
      '2026-12-17',
      'c1',
    );

    expect(turn.message.blocks[0]).toEqual({
      type: 'action_draft',
      actionDraft: {
        id: 'ad-1',
        entity: 'subscription',
        action: 'create',
        targetId: null,
        title: 'Internet',
        subtitle: null,
        rows: [
          { field: 'first_charge_on', before: null, after: '2027-01-10', format: 'date' },
          { field: 'frequency', before: null, after: 'monthly', format: 'choice' },
        ],
        missing: ['source_id'],
        status: 'pending',
        resultId: null,
        currency: 'COP',
      },
    });
  });

  it('reads the action drafts of a capture, and tolerates a server without them', async () => {
    http.post.mockResolvedValueOnce({
      data: {
        drafts: [],
        debt_drafts: [],
        action_drafts: [wire()],
        clarification: null,
        usage,
      },
    });
    const outcome = await repository.parseCapture(
      'internet los 10',
      'text',
      '2026-12-17',
    );
    expect(outcome.actionDrafts.map((draft) => draft.id)).toEqual(['ad-1']);

    http.post.mockResolvedValueOnce({
      data: { drafts: [], debt_drafts: [], clarification: '¿Cuánto?', usage },
    });
    const older = await repository.parseCapture('algo', 'text', '2026-12-17');
    expect(older.actionDrafts).toEqual([]);
  });

  it('confirms with the overrides keyed by field, and the day', async () => {
    http.post.mockResolvedValue({
      data: { draft: wire({ status: 'confirmed', result_id: 's-9', missing: [] }) },
    });

    const done = await repository.confirmActionDraft(
      'ad-1',
      { source_id: 'acc-1', amount: 89_000 },
      '2026-12-17',
    );

    expect(http.post).toHaveBeenCalledWith(
      '/assistant/action-drafts/ad-1/confirm',
      { overrides: { source_id: 'acc-1', amount: 89_000 } },
      { params: { today: '2026-12-17' } },
    );
    expect(done.status).toBe('confirmed');
    expect(done.resultId).toBe('s-9');
  });

  it('sends no overrides when the card had nothing to answer', async () => {
    http.post.mockResolvedValue({ data: { draft: wire({ status: 'confirmed' }) } });

    await repository.confirmActionDraft('ad-1', {}, '2026-12-17');

    expect(http.post.mock.calls[0]?.[1]).toEqual({});
  });

  it('keeps the code of the rule that refused the confirm', async () => {
    http.post.mockRejectedValueOnce(refusal(403, 'categories.limit_reached'));

    const error = await repository
      .confirmActionDraft('ad-1', {}, '2026-12-17')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ActionDraftRejectedError);
    expect((error as ActionDraftRejectedError).reason).toBe('categories.limit_reached');
  });

  it('still says «already settled» with its own error', async () => {
    http.post.mockRejectedValueOnce(refusal(409, 'assistant.draft_not_pending'));

    await expect(
      repository.confirmActionDraft('ad-1', {}, '2026-12-17'),
    ).rejects.toBeInstanceOf(DraftNotPendingError);
  });

  it('discards', async () => {
    http.post.mockResolvedValue({ data: { draft: wire({ status: 'discarded' }) } });

    const draft = await repository.discardActionDraft('ad-1');

    expect(http.post).toHaveBeenCalledWith('/assistant/action-drafts/ad-1/discard', {});
    expect(draft.status).toBe('discarded');
  });
});
