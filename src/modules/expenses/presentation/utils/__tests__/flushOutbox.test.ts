/**
 * Sending what was captured without signal: oldest first, one reading per phrase,
 * and nothing lost or doubled when the connection drops half way.
 */

import { RegistrationLimitReachedError } from '@/modules/assistant/domain';
import type {
  MovementDraft,
  ParseOutcome,
} from '@/modules/assistant/domain/types/Assistant';
import type { NewMovement } from '@/modules/movements/domain';

import type { CaptureItem } from '../../stores/useExpenseSheetStore';
import { useOutboxStore, type OutboxEntry } from '../../stores/useOutboxStore';
import { flushOutbox, type FlushDeps } from '../flushOutbox';

const draft = (id: string): MovementDraft => ({
  id,
  type: 'expense',
  description: 'Almuerzo',
  amount: 15_000,
  currency: 'COP',
  sourceType: 'account',
  sourceId: 'acc-1',
  destinationType: null,
  destinationId: null,
  categoryId: null,
  occurredOn: '2026-12-12',
  status: 'pending',
  movementId: null,
});

const outcome = (overrides: Partial<ParseOutcome> = {}): ParseOutcome => ({
  drafts: [draft('d-1')],
  debtDrafts: [],
  actionDrafts: [],
  clarification: null,
  notice: null,
  usage: {} as ParseOutcome['usage'],
  ...overrides,
});

const phrase = (id: string, at: string, overrides: object = {}): OutboxEntry =>
  ({
    id,
    userId: 'ana',
    kind: 'phrase',
    text: `texto ${id}`,
    source: 'text',
    capturedOn: '2026-12-12',
    capturedAt: at,
    parsed: null,
    attempts: 0,
    blocked: null,
    ...overrides,
  }) as OutboxEntry;

const MOVEMENT: NewMovement = {
  type: 'expense',
  description: 'Café',
  amount: 5_000,
  source: { type: 'account', id: 'acc-1' },
  destination: null,
  categoryId: null,
  occurredOn: '2026-12-12',
};

const manual = (id: string, at: string, overrides: object = {}): OutboxEntry =>
  ({
    id,
    userId: 'ana',
    kind: 'movement',
    movement: MOVEMENT,
    idempotencyKey: `key-${id}`,
    capturedAt: at,
    attempts: 0,
    blocked: null,
    ...overrides,
  }) as OutboxEntry;

const savedItem = (id: string): CaptureItem =>
  ({
    id,
    record: { kind: 'movement', movementId: `m-${id}` },
    problem: null,
  }) as CaptureItem;

let online = true;
const parse = jest.fn();
const save = jest.fn();
const create = jest.fn();

const deps = (): FlushDeps => ({
  userId: 'ana',
  captureId: 7,
  isOnline: () => online,
  parse,
  save,
  create,
});

const entry = (id: string) =>
  useOutboxStore.getState().entries.find((candidate) => candidate.id === id);

beforeEach(() => {
  online = true;
  parse.mockReset().mockResolvedValue(outcome());
  save
    .mockReset()
    .mockImplementation(async (parsed: ParseOutcome) =>
      parsed.drafts.map((d) => savedItem(d.id)),
    );
  create.mockReset().mockResolvedValue({ id: 'new-movement' });
  useOutboxStore.setState({ entries: [], hydrated: true, sending: false });
});

describe('flushOutbox', () => {
  it('sends entries oldest first and takes each one out when it is saved', async () => {
    useOutboxStore.setState({
      entries: [
        phrase('second', '2026-12-12T10:00:00.000Z'),
        manual('first', '2026-12-12T09:00:00.000Z'),
      ],
    });

    const { items } = await flushOutbox(deps());

    expect(create.mock.invocationCallOrder[0]!).toBeLessThan(
      parse.mock.invocationCallOrder[0]!,
    );
    expect(items).toHaveLength(2);
    expect(useOutboxStore.getState().entries).toEqual([]);
  });

  it('stops without touching anything when the connection is gone, and keeps everything', async () => {
    online = false;
    useOutboxStore.setState({ entries: [phrase('a', '2026-12-12T09:00:00.000Z')] });
    await flushOutbox(deps());
    expect(parse).not.toHaveBeenCalled();

    online = true;
    parse.mockImplementation(async () => {
      online = false;
      throw new Error('network');
    });
    useOutboxStore.setState({
      entries: [
        phrase('a', '2026-12-12T09:00:00.000Z'),
        phrase('b', '2026-12-12T10:00:00.000Z'),
      ],
    });

    await flushOutbox(deps());

    expect(parse).toHaveBeenCalledTimes(1);
    expect(entry('a')).toMatchObject({ attempts: 0, blocked: null });
    expect(entry('b')).toBeDefined();
  });

  it('reads a phrase once, on the day it was said, and only confirms on the retry', async () => {
    useOutboxStore.setState({ entries: [phrase('a', '2026-12-12T09:00:00.000Z')] });
    save.mockImplementationOnce(async () => {
      online = false;
      return [{ ...savedItem('d-1'), record: null, confirmFailure: 'error' }];
    });

    await flushOutbox(deps());

    expect(parse).toHaveBeenCalledWith({
      text: 'texto a',
      source: 'text',
      today: '2026-12-12',
    });
    // The reading is stored before the confirm, and survives its failure.
    expect(entry('a')).toMatchObject({ parsed: { drafts: [{ id: 'd-1' }] } });

    online = true;
    await flushOutbox(deps());

    expect(parse).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(2);
    expect(entry('a')).toBeUndefined();
  });

  it('counts a draft flagged as already saved as saved, and shows no failure for it', async () => {
    useOutboxStore.setState({
      entries: [phrase('a', '2026-12-12T09:00:00.000Z', { parsed: outcome() })],
    });
    save.mockResolvedValue([
      { ...savedItem('d-1'), record: null, confirmFailure: 'already-saved' },
    ]);

    const { items } = await flushOutbox(deps());

    expect(items).toEqual([]);
    expect(entry('a')).toBeUndefined();
  });

  it('blocks a phrase over the quota, and one the agent did not understand', async () => {
    useOutboxStore.setState({
      entries: [
        phrase('quota', '2026-12-12T09:00:00.000Z'),
        phrase('vague', '2026-12-12T10:00:00.000Z'),
      ],
    });
    parse
      .mockRejectedValueOnce(new RegistrationLimitReachedError())
      .mockResolvedValueOnce(outcome({ drafts: [], clarification: '¿Cuánto fue?' }));

    await flushOutbox(deps());

    expect(entry('quota')).toMatchObject({ blocked: { reason: 'quota' } });
    expect(entry('vague')).toMatchObject({
      blocked: { reason: 'unclear', message: '¿Cuánto fue?' },
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('gives up on a phrase after three failed readings while online', async () => {
    useOutboxStore.setState({ entries: [phrase('a', '2026-12-12T09:00:00.000Z')] });
    parse.mockRejectedValue(new Error('500'));

    await flushOutbox(deps());
    await flushOutbox(deps());
    expect(entry('a')).toMatchObject({ attempts: 2, blocked: null });
    await flushOutbox(deps());

    expect(entry('a')).toMatchObject({ blocked: { reason: 'rejected' } });
  });

  it('retries a movement with the key it was captured with, and blocks it after three refusals', async () => {
    useOutboxStore.setState({ entries: [manual('m', '2026-12-12T09:00:00.000Z')] });
    create.mockImplementationOnce(async () => {
      online = false;
      throw new Error('network');
    });

    // Offline does not count: nobody refused anything.
    await flushOutbox(deps());
    expect(entry('m')).toMatchObject({ attempts: 0, blocked: null });

    online = true;
    create.mockRejectedValue(new Error('500'));
    await flushOutbox(deps());
    await flushOutbox(deps());
    expect(entry('m')).toMatchObject({ attempts: 2, blocked: null });
    await flushOutbox(deps());

    expect(create).toHaveBeenCalledTimes(4);
    for (const call of create.mock.calls) expect(call).toEqual([MOVEMENT, 'key-m']);
    expect(entry('m')).toMatchObject({ blocked: { reason: 'rejected' } });
  });

  it('tells what it saved and keeps what it could not in the list, by name', async () => {
    useOutboxStore.setState({
      entries: [
        phrase('a', '2026-12-12T09:00:00.000Z', {
          parsed: outcome({ drafts: [draft('d-1'), draft('d-2')] }),
        }),
      ],
    });
    save.mockResolvedValue([
      savedItem('d-1'),
      {
        ...savedItem('d-2'),
        description: 'taxi',
        record: null,
        problem: 'Falta la cuenta',
      },
    ]);

    const { items } = await flushOutbox(deps());

    // Nothing that needs the person rides on a card that goes away by itself.
    expect(items.map((item) => item.id)).toEqual(['d-1']);
    expect(entry('a')).toMatchObject({
      blocked: { reason: 'incomplete', message: 'taxi' },
    });
  });

  it('tries a confirm the server failed three times before asking the person', async () => {
    useOutboxStore.setState({
      entries: [phrase('a', '2026-12-12T09:00:00.000Z', { parsed: outcome() })],
    });
    save.mockResolvedValue([
      {
        ...savedItem('d-1'),
        description: 'almuerzo',
        record: null,
        confirmFailure: 'error',
      },
    ]);

    await flushOutbox(deps());
    await flushOutbox(deps());
    expect(entry('a')).toMatchObject({ attempts: 2, blocked: null });
    await flushOutbox(deps());

    expect(parse).not.toHaveBeenCalled();
    expect(entry('a')).toMatchObject({
      blocked: { reason: 'incomplete', message: 'almuerzo' },
    });
  });

  it('leaves another user’s entries untouched', async () => {
    useOutboxStore.setState({
      entries: [
        phrase('mine', '2026-12-12T09:00:00.000Z'),
        phrase('theirs', '2026-12-12T08:00:00.000Z', { userId: 'laura' }),
      ],
    });

    await flushOutbox(deps());

    expect(parse).toHaveBeenCalledTimes(1);
    expect(entry('theirs')).toMatchObject({ userId: 'laura', parsed: null });
    expect(entry('mine')).toBeUndefined();
  });

  it('runs one flush at a time', async () => {
    useOutboxStore.setState({ entries: [phrase('a', '2026-12-12T09:00:00.000Z')] });

    const [first, second] = await Promise.all([flushOutbox(deps()), flushOutbox(deps())]);

    expect(parse).toHaveBeenCalledTimes(1);
    expect(first.items.length + second.items.length).toBe(1);
  });
});
