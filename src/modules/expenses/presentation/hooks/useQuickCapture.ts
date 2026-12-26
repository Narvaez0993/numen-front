/**
 * The capture's conductor: a voice (or a line of text) in, saved money out.
 *
 * It owns the one speech recognizer of the capture — the recognizer's events are
 * global, so two instances would both hear every word — and the three ways to
 * reach it share it:
 *
 * - **holding the +**: talk while pressing, let go to save. The screen never
 *   opens; the words travel in the background and the result card says what
 *   became of them.
 * - **tapping the +**: the screen opens already listening and «Listo» closes it.
 *   Same background trip from there.
 * - **«¿Algo más?» on the review**: the one capture that stays on screen, because
 *   the user is already reading the list it lands in.
 *
 * Nothing waits for a «Registrar». What the agent understood is saved on the
 * spot, with the gaps filled from memory (the account that category usually
 * comes out of), and every correction afterwards is an edit of the saved
 * movement. Only what cannot honestly be guessed — which account a loan left
 * from, which debt an abono pays — waits for a tap.
 */

import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAccounts } from '@/modules/accounts/presentation/hooks/useAccounts';
import {
  DraftNotPendingError,
  RegistrationLimitReachedError,
} from '@/modules/assistant/domain';
import type {
  ActionDraft,
  ActionDraftOverrides,
  CaptureSource,
  DebtDraft,
  DebtDraftOverrides,
  DraftOverrides,
  MovementDraft,
  ParseOutcome,
} from '@/modules/assistant/domain/types/Assistant';
import {
  useConfirmActionDraft,
  useConfirmDebtDraft,
  useConfirmDraft,
  useDiscardActionDraft,
  useDiscardDebtDraft,
  useDiscardDraft,
  useParseCapture,
} from '@/modules/assistant/presentation/hooks/useAssistantMutations';
import { actionErrorMessage } from '@/modules/assistant/presentation/utils/actionDraftView';
import {
  useDeleteDebt,
  useRemoveDebtPayment,
} from '@/modules/deudas/presentation/hooks/useDebtMutations';
import {
  canCountInNextMonth,
  nextMonthKey,
  type MovementPatch,
  type SourceRef,
} from '@/modules/movements/domain';
import { useMovementCatalogs } from '@/modules/movements/presentation/hooks/useMovementCatalogs';
import {
  useDeleteMovement,
  useUpdateMovement,
} from '@/modules/movements/presentation/hooks/useMovementMutations';
import { isOnline } from '@/shared/presentation/network/connectivity';
import { toIsoDate } from '@/shared/presentation/utils/dates';
import { useSpeechRecognition } from '@/shared/presentation/voice/useSpeechRecognition';

import {
  nextResultId,
  useExpenseSheetStore,
  type CaptureItem,
} from '../stores/useExpenseSheetStore';

import { queuePhrase } from '../utils/outboxCapture';

import { useCaptureMemory } from './useCaptureMemory';
import { useOutboxFlush } from './useOutboxFlush';

/** Where the words go once the mic closes. */
type Destination = 'background' | 'review';

/** The + pressed and held: nothing, talking, or dragged far enough to cancel. */
export type HoldState = 'idle' | 'holding' | 'cancel';

/** What a saved card may change. Money that moved changes by editing it. */
export type ItemChange = {
  amount?: number;
  description?: string;
  categoryId?: string;
  source?: SourceRef;
  /** `null` takes the expense out of its pocket; always sent with a new account. */
  pocketId?: string | null;
  occurredOn?: string;
  /** `null` takes an income's month-end mark off. */
  countsIn?: string | null;
};

/** The capture heard words and made nothing of them. */
const understoodNothing = (outcome: ParseOutcome) =>
  outcome.drafts.length +
    outcome.debtDrafts.length +
    // A capture kept by the outbox before actions existed has no such list.
    (outcome.actionDrafts?.length ?? 0) ===
  0;

const spendable = (ref: SourceRef | null): ref is SourceRef =>
  ref !== null && (ref.type === 'account' || ref.type === 'credit_card');

export function useQuickCapture() {
  const { t } = useTranslation();
  const today = useMemo(() => toIsoDate(new Date()), []);

  const parse = useParseCapture(today);
  const confirmDraft = useConfirmDraft(today);
  const confirmDebtDraft = useConfirmDebtDraft(today);
  const discardDraft = useDiscardDraft();
  const discardDebtDraft = useDiscardDebtDraft();
  const confirmActionDraft = useConfirmActionDraft(today);
  const discardActionDraft = useDiscardActionDraft();
  const updateMovement = useUpdateMovement();
  const deleteMovement = useDeleteMovement();
  const deleteDebt = useDeleteDebt();
  const removeDebtPayment = useRemoveDebtPayment(today);
  const catalogs = useMovementCatalogs();
  const accounts = useAccounts();
  const memory = useCaptureMemory();

  /** Where the next final transcript goes; `null` means it was thrown away. */
  const destinationRef = useRef<Destination | null>(null);
  /** The same, for rendering: the review draws its recorder only for its own. */
  const [listeningFor, setListeningFor] = useState<Destination | null>(null);
  const setDestination = useCallback((next: Destination | null) => {
    destinationRef.current = next;
    setListeningFor(next);
  }, []);
  const [hold, setHold] = useState<HoldState>('idle');
  const holdStartedRef = useRef(0);
  /** The typed line of the bar — the screen's and the review's. */
  const [text, setText] = useState('');
  const [elapsed, setElapsed] = useState(0);
  /** A capture from the review is being read; its outline sits under the cards. */
  const [reviewBusy, setReviewBusy] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  // Live reads: the callbacks below run long after the render that made them.
  const memoryRef = useRef(memory);
  memoryRef.current = memory;
  const accountsRef = useRef(accounts.data);
  accountsRef.current = accounts.data;
  const catalogsRef = useRef(catalogs);
  catalogsRef.current = catalogs;

  // Account and category names bias the recognizer toward the words that matter
  // in this app («Nequi» beats «net key»).
  const contextualStrings = useMemo(
    () => [
      ...Object.values(catalogs.sourceById).map((source) => source.name),
      ...Object.values(catalogs.categoryById).map((category) => category.name),
    ],
    [catalogs],
  );

  const showHint = useCallback((message: string) => {
    useExpenseSheetStore.getState().setResult({
      id: nextResultId(),
      phase: 'hint',
      message,
    });
  }, []);

  /** The account money of this kind comes out of when the sentence did not say. */
  const fallbackSource = useCallback(
    (type: MovementDraft['type'], categoryId: string | null): SourceRef | null => {
      const usual = memoryRef.current.usualSource(type, categoryId);
      if (spendable(usual)) return usual;
      const first = accountsRef.current?.accounts[0];
      if (first) return { type: 'account', id: first.id };
      const card = accountsRef.current?.creditCards[0];
      return card ? { type: 'credit_card', id: card.id } : null;
    },
    [],
  );

  /**
   * A confirm that failed. Which way matters to the outbox: «not pending» means an
   * earlier attempt already saved it, so it is not a failure at all there.
   */
  const failedConfirm = useCallback(
    (item: CaptureItem, error: unknown): CaptureItem =>
      error instanceof DraftNotPendingError
        ? { ...item, confirmFailure: 'already-saved' }
        : {
            ...item,
            problem: t('expenses.quick.problem.saveFailed'),
            confirmFailure: 'error',
          },
    [t],
  );

  /** One movement draft, saved — with what it did not say filled from memory. */
  const saveMovement = useCallback(
    async (draft: MovementDraft, captureId: number, fresh: boolean) => {
      const recalled =
        draft.type === 'transfer'
          ? null
          : memoryRef.current.recall(draft.description, draft.type);
      const categoryId =
        draft.categoryId ??
        (draft.type === 'transfer' ? null : (recalled?.categoryId ?? null));
      const said: SourceRef | null =
        draft.sourceType !== null && draft.sourceId !== null
          ? { type: draft.sourceType, id: draft.sourceId }
          : null;
      const recalledSource = recalled?.source ?? null;
      const source =
        said ??
        (spendable(recalledSource)
          ? recalledSource
          : fallbackSource(draft.type, categoryId));

      const item: CaptureItem = {
        id: draft.id,
        captureId,
        kind: 'movement',
        movementDraft: draft,
        debtDraft: null,
        type: draft.type,
        incoming: draft.type === 'income',
        description: draft.description,
        amount: draft.amount,
        categoryId,
        source,
        pocketId: null,
        occurredOn: draft.occurredOn,
        countsIn: null,
        countsInRemembered: false,
        record: null,
        problem: null,
        note: null,
        fresh,
      };
      if (source === null) {
        return { ...item, problem: t('expenses.quick.problem.noSource') };
      }

      const overrides: DraftOverrides = {};
      if (draft.categoryId === null && categoryId !== null)
        overrides.categoryId = categoryId;
      if (said === null && (source.type === 'account' || source.type === 'credit_card')) {
        overrides.sourceType = source.type;
        overrides.sourceId = source.id;
      }
      try {
        const done = await confirmDraft.mutateAsync({
          draftId: draft.id,
          overrides: Object.keys(overrides).length > 0 ? overrides : undefined,
        });
        const saved = {
          ...item,
          record: { kind: 'movement' as const, movementId: done.movementId },
        };
        // Words marked for next month last time come marked again. The draft's
        // confirmation carries no mark, so it goes on as an edit right after.
        const remembered =
          canCountInNextMonth(draft.type, draft.occurredOn) &&
          memoryRef.current.marksNextMonth(draft.description);
        if (!remembered) return saved;
        const countsIn = nextMonthKey(draft.occurredOn);
        try {
          await updateMovement.mutateAsync({ id: done.movementId, patch: { countsIn } });
          return { ...saved, countsIn, countsInRemembered: true };
        } catch {
          // Saved all the same, in its own month: the pill says nothing about a mark.
          return saved;
        }
      } catch (error) {
        return failedConfirm(item, error);
      }
    },
    [confirmDraft, failedConfirm, fallbackSource, t, updateMovement],
  );

  /**
   * A debt saves itself only when nothing about it is a guess. Which account a
   * loan left from is the user's money moving, and «no movió plata» is a real
   * answer — so an unknown account waits for them instead of borrowing memory's.
   */
  const saveDebt = useCallback(
    async (draft: DebtDraft, captureId: number, fresh: boolean) => {
      const item: CaptureItem = {
        id: draft.id,
        captureId,
        kind: 'debt',
        movementDraft: null,
        debtDraft: draft,
        type: 'expense',
        incoming: draft.direction === 'incoming',
        description: draft.counterpartyName || t('assistant.debtDraft.someone'),
        amount: draft.amount,
        categoryId: null,
        source:
          draft.accountId !== null ? { type: 'account', id: draft.accountId } : null,
        pocketId: null,
        occurredOn: today,
        countsIn: null,
        countsInRemembered: false,
        record: null,
        problem: null,
        note: null,
        fresh,
      };
      const needs =
        draft.accountId === null ||
        (draft.kind === 'payment' && draft.targetDebtId === null);
      if (needs) {
        return { ...item, problem: t('expenses.quick.problem.debtQuestion') };
      }
      try {
        const done = await confirmDebtDraft.mutateAsync({ draftId: draft.id });
        return {
          ...item,
          record:
            done.movementId !== null
              ? {
                  kind: 'payment' as const,
                  debtId: done.debtId,
                  movementId: done.movementId,
                }
              : { kind: 'debt' as const, debtId: done.debtId },
        };
      } catch (error) {
        return failedConfirm(item, error);
      }
    },
    [confirmDebtDraft, failedConfirm, t, today],
  );

  /**
   * An action never saves itself. A movement said out loud is a fact the user
   * just lived; «recuérdame pagar el internet los 10» creates something that
   * keeps acting later, so it waits on its card for a yes.
   */
  const stageAction = useCallback(
    (draft: ActionDraft, captureId: number, fresh: boolean): CaptureItem => ({
      id: draft.id,
      captureId,
      kind: 'action',
      movementDraft: null,
      debtDraft: null,
      actionDraft: draft,
      type: 'expense',
      incoming: false,
      description:
        draft.title ||
        t(`assistant.action.entity.${draft.entity}`, {
          defaultValue: t('assistant.action.entityFallback'),
        }),
      amount: 0,
      categoryId: null,
      source: null,
      pocketId: null,
      occurredOn: today,
      countsIn: null,
      countsInRemembered: false,
      record: null,
      problem: t('expenses.quick.problem.actionReview'),
      note: null,
      fresh,
    }),
    [t, today],
  );

  const saveOutcome = useCallback(
    async (outcome: ParseOutcome, captureId: number, fresh: boolean) =>
      Promise.all([
        ...outcome.drafts.map((draft) => saveMovement(draft, captureId, fresh)),
        ...outcome.debtDrafts.map((draft) => saveDebt(draft, captureId, fresh)),
        ...(outcome.actionDrafts ?? []).map((draft) =>
          stageAction(draft, captureId, fresh),
        ),
      ]),
    [saveDebt, saveMovement, stageAction],
  );

  // Captures made without signal go out from here: the conductor already knows how
  // to read, save and fill from memory, and the outbox reuses all of it.
  useOutboxFlush({
    parse: (input) => parse.mutateAsync(input),
    save: (outcome, captureId) => saveOutcome(outcome, captureId, false),
    ready: accounts.data !== undefined,
  });

  /**
   * Keeps a phrase for when the signal returns. `show` is false when a newer capture
   * owns the card: the words are kept all the same.
   */
  const queueOffline = useCallback(
    (said: string, source: CaptureSource, id: number, show: boolean) => {
      const entryId = queuePhrase(said, source);
      if (entryId === null) return false;
      if (show) {
        useExpenseSheetStore
          .getState()
          .setResult({ id, phase: 'queued', detail: `«${said}»`, entryId });
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      return true;
    },
    [],
  );

  /**
   * The capture that leaves the screen. The card that floats over the tabs is
   * its only voice: first «anotando», then what was saved or what is missing.
   */
  const submitBackground = useCallback(
    async (said: string, source: CaptureSource) => {
      const store = useExpenseSheetStore.getState();
      const id = nextResultId();
      // No signal: no request to wait for, the words are kept for later.
      if (!isOnline() && queueOffline(said, source, id, true)) return;
      store.setResult({ id, phase: 'thinking', phrase: said });
      // Only the newest capture may write over the card and the review list.
      const current = () => useExpenseSheetStore.getState().result?.id === id;

      try {
        const outcome = await parse.mutateAsync({ text: said, source });
        if (understoodNothing(outcome)) {
          if (current()) {
            store.setResult({
              id,
              phase: 'failed',
              phrase: said,
              message: outcome.clarification ?? t('expenses.sheet.parseFailed'),
              next: 'retype',
            });
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          }
          return;
        }
        const items = await saveOutcome(outcome, id, false);
        if (!current()) return;
        store.setPhrase(said);
        store.setItems(items);
        store.setNotice(outcome.notice);
        const complete = items.every((item) => item.record !== null);
        store.setResult({ id, phase: complete ? 'saved' : 'incomplete' });
        void Haptics.notificationAsync(
          complete
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Warning,
        );
      } catch (error) {
        // The request that just failed is what told the app it is offline.
        if (!isOnline() && queueOffline(said, source, id, current())) return;
        if (!current()) return;
        const quota = error instanceof RegistrationLimitReachedError;
        store.setResult({
          id,
          phase: 'failed',
          phrase: said,
          message: quota
            ? t('expenses.sheet.quotaExhausted')
            : t('expenses.sheet.parseFailed'),
          // The habit never hard-blocks: out of captures, the form is still there.
          next: quota ? 'manual' : 'retype',
        });
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    },
    [parse, queueOffline, saveOutcome, t],
  );

  /** «¿Algo más?» — the one capture that lands in the list on screen. */
  const submitReview = useCallback(
    async (said: string, source: CaptureSource) => {
      const store = useExpenseSheetStore.getState();
      setInlineError(null);
      // No card here, so the screen itself says the words were kept.
      if (!isOnline() && queuePhrase(said, source) !== null) {
        setInlineError(t('outbox.queued.inline'));
        return;
      }
      setReviewBusy(true);
      try {
        const outcome = await parse.mutateAsync({ text: said, source });
        if (understoodNothing(outcome)) {
          setInlineError(outcome.clarification ?? t('expenses.sheet.parseFailed'));
          if (source === 'text') setText(said);
          return;
        }
        const items = await saveOutcome(outcome, nextResultId(), true);
        const latest = useExpenseSheetStore.getState();
        // Each thing said keeps its own voice: «… 6 mil · Gaseosa de 3 mil».
        store.setPhrase(latest.phrase !== null ? `${latest.phrase} · ${said}` : said);
        store.appendItems(items);
        if (outcome.notice !== null) store.setNotice(outcome.notice);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (error) {
        if (!isOnline() && queuePhrase(said, source) !== null) {
          setInlineError(t('outbox.queued.inline'));
          return;
        }
        if (source === 'text') setText(said);
        setInlineError(
          error instanceof RegistrationLimitReachedError
            ? t('expenses.sheet.quotaExhausted')
            : t('expenses.sheet.parseFailed'),
        );
      } finally {
        setReviewBusy(false);
      }
    },
    [parse, saveOutcome, t],
  );

  const onFinal = useCallback(
    (transcript: string, errorCode: string | null) => {
      const destination = destinationRef.current;
      setDestination(null);
      setHold('idle');
      if (destination === null) return;

      const store = useExpenseSheetStore.getState();
      if (!transcript) {
        // A hard recognizer error is not «you were quiet» — say the truth.
        // Without signal the recognizer may hear nothing for that reason alone.
        const message = !isOnline()
          ? t('outbox.voiceOffline')
          : errorCode !== null && errorCode !== 'no-speech'
            ? t('expenses.sheet.voiceUnavailable')
            : t('expenses.sheet.nothingHeard');
        if (destination === 'review' || store.open) {
          setInlineError(message);
          if (store.flow === 'recording') store.setFlow('entry');
        } else {
          showHint(message);
        }
        return;
      }
      if (destination === 'review') {
        void submitReview(transcript, 'voice');
        return;
      }
      // The session's backstop can end it with the screen still up.
      if (store.open) store.closeSheet();
      void submitBackground(transcript, 'voice');
    },
    [setDestination, showHint, submitBackground, submitReview, t],
  );

  const speech = useSpeechRecognition({ onFinal, contextualStrings });
  const speechRef = useRef(speech);
  speechRef.current = speech;

  // ── Holding the + ────────────────────────────────────────────────────────

  const startHold = useCallback(() => {
    if (speechRef.current.status !== 'idle') return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    holdStartedRef.current = Date.now();
    setDestination('background');
    setHold('holding');
    void speechRef.current.start().then((started) => {
      if (started) return;
      setDestination(null);
      setHold('idle');
      showHint(
        speechRef.current.permission === 'denied'
          ? t('expenses.quick.hint.micDenied')
          : t('expenses.sheet.voiceUnavailable'),
      );
    });
  }, [setDestination, showHint, t]);

  /** Dragged past the line (or back): the bubble says what letting go will do. */
  const armCancel = useCallback((armed: boolean) => {
    setHold((current) => {
      if (current === 'idle') return current;
      const next = armed ? 'cancel' : 'holding';
      if (next !== current) void Haptics.selectionAsync();
      return next;
    });
  }, []);

  const endHold = useCallback(
    (cancel: boolean) => {
      const current = speechRef.current;
      if (cancel) {
        setDestination(null);
        current.abort();
        setHold('idle');
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        return;
      }
      // Let go before the mic opened: there are no words, only a tap that lasted.
      if (current.status === 'starting' || Date.now() - holdStartedRef.current < 450) {
        setDestination(null);
        current.abort();
        setHold('idle');
        showHint(t('expenses.quick.hint.keepHolding'));
        return;
      }
      current.stop();
      // The overlay leaves now; the words follow on the recognizer's `end`.
      setHold('idle');
    },
    [setDestination, showHint, t],
  );

  // ── The screen ──────────────────────────────────────────────────────────

  /** The screen opened listening (a tap on +, or «Dilo» from the form). */
  const startListening = useCallback(
    async (destination: Destination) => {
      setInlineError(null);
      const store = useExpenseSheetStore.getState();
      if (speechRef.current.status !== 'idle') return false;
      setDestination(destination);
      const started = await speechRef.current.start();
      if (started) {
        store.setFlow(destination === 'review' ? 'review' : 'recording');
        return true;
      }
      setDestination(null);
      // Denied permission renders its own line; anything else means there is no
      // recognizer at all (simulators, mostly) and typing is the way in.
      setInlineError(
        speechRef.current.permission === 'denied'
          ? t('expenses.quick.hint.micDenied')
          : t('expenses.sheet.voiceUnavailable'),
      );
      return false;
    },
    [setDestination, t],
  );

  /** «Listo»: the screen goes; the words are already on their way. */
  const finishListening = useCallback(() => {
    const current = speechRef.current;
    // Warming up is not listening: stopping there would end a session that
    // never opened, and the tap would read as the app ignoring you.
    if (current.status === 'starting') return;
    current.stop();
    if (destinationRef.current === 'background') {
      useExpenseSheetStore.getState().closeSheet();
    }
  }, []);

  /** The ✕ in the recorder: no words, nothing charged — and the keyboard. */
  const cancelListening = useCallback(() => {
    setDestination(null);
    speechRef.current.abort();
    const store = useExpenseSheetStore.getState();
    if (store.flow === 'recording') store.setFlow('entry');
  }, [setDestination]);

  const submitTyped = useCallback(
    // The keyboard's send key hands over the field's own text: a fast typist's
    // last letter can still be on its way into state.
    (where: Destination, typed?: string) => {
      const trimmed = (typed ?? text).trim();
      if (trimmed.length === 0) return;
      setText('');
      setInlineError(null);
      if (where === 'review') {
        void submitReview(trimmed, 'text');
        return;
      }
      useExpenseSheetStore.getState().closeSheet();
      void submitBackground(trimmed, 'text');
    },
    [submitBackground, submitReview, text],
  );

  // ── Corrections and undo ────────────────────────────────────────────────

  /**
   * A chip or the amount sheet changed a card. Saved, it is an edit of the
   * movement; still a draft (no account to save it to), it is the missing
   * answer, and the card saves itself with it.
   */
  const updateItem = useCallback(
    (id: string, change: ItemChange, note: string | null) => {
      const store = useExpenseSheetStore.getState();
      const before = store.items.find((item) => item.id === id);
      if (!before) return;
      store.patchItem(id, { ...change, note: note ?? before.note });

      if (before.record?.kind === 'movement') {
        const patch: MovementPatch = { ...change };
        updateMovement.mutate(
          { id: before.record.movementId, patch },
          {
            onError: () => {
              useExpenseSheetStore.getState().patchItem(id, before);
              setInlineError(t('expenses.quick.problem.editFailed'));
            },
          },
        );
        return;
      }

      if (before.kind === 'movement' && before.movementDraft !== null) {
        const next = { ...before, ...change };
        if (next.source === null) return;
        const overrides: DraftOverrides = {
          amount: next.amount,
          description: next.description,
          categoryId: next.categoryId,
          occurredOn: next.occurredOn,
        };
        if (next.source.type === 'account' || next.source.type === 'credit_card') {
          overrides.sourceType = next.source.type;
          overrides.sourceId = next.source.id;
        }
        confirmDraft.mutate(
          { draftId: before.movementDraft.id, overrides },
          {
            onSuccess: (done) => {
              useExpenseSheetStore.getState().patchItem(id, {
                record: { kind: 'movement', movementId: done.movementId },
                problem: null,
              });
              // The confirmation carries no pocket; it goes on as an edit right after.
              if (next.pocketId) {
                updateMovement.mutate({
                  id: done.movementId,
                  patch: { pocketId: next.pocketId },
                });
              }
            },
            onError: () =>
              useExpenseSheetStore
                .getState()
                .patchItem(id, { problem: t('expenses.quick.problem.saveFailed') }),
          },
        );
      }
    },
    [confirmDraft, t, updateMovement],
  );

  /** A debt that waited for its answers, answered. */
  const answerDebt = useCallback(
    (id: string, overrides: DebtDraftOverrides | undefined) => {
      const item = useExpenseSheetStore.getState().items.find((entry) => entry.id === id);
      if (!item?.debtDraft) return;
      confirmDebtDraft.mutate(
        { draftId: item.debtDraft.id, overrides },
        {
          onSuccess: (done) => {
            useExpenseSheetStore.getState().patchItem(id, {
              record:
                done.movementId !== null
                  ? { kind: 'payment', debtId: done.debtId, movementId: done.movementId }
                  : { kind: 'debt', debtId: done.debtId },
              debtDraft: done.draft,
              source:
                done.draft.accountId !== null
                  ? { type: 'account', id: done.draft.accountId }
                  : null,
              problem: null,
            });
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
          onError: () =>
            useExpenseSheetStore
              .getState()
              .patchItem(id, { problem: t('expenses.quick.problem.saveFailed') }),
        },
      );
    },
    [confirmDebtDraft, t],
  );

  /** An action's card, answered with a yes. A refusal leaves the card as it was. */
  const answerAction = useCallback(
    (id: string, overrides: ActionDraftOverrides | undefined) => {
      const item = useExpenseSheetStore.getState().items.find((entry) => entry.id === id);
      if (!item?.actionDraft) return;
      setInlineError(null);
      confirmActionDraft.mutate(
        { draftId: item.actionDraft.id, overrides },
        {
          onSuccess: (done) => {
            useExpenseSheetStore.getState().patchItem(id, {
              record: { kind: 'action', draftId: done.id },
              actionDraft: done,
              problem: null,
            });
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
          onError: (error) => setInlineError(actionErrorMessage(error, t)),
        },
      );
    },
    [confirmActionDraft, t],
  );

  /**
   * Undo is a real revert, and it is not one operation. A movement is deleted;
   * a new debt is deleted with its loan transfer; an abono is undone by deleting
   * the movement that carried it — the debt has to survive that one. A card that
   * never saved only has its draft thrown away.
   */
  const undo = useCallback(
    (ids: readonly string[]) => {
      const store = useExpenseSheetStore.getState();
      const failed = () => setInlineError(t('movements.errors.undoFailed'));
      for (const item of store.items.filter((entry) => ids.includes(entry.id))) {
        const record = item.record;
        if (record === null) {
          if (item.kind === 'movement') discardDraft.mutate(item.id);
          else if (item.kind === 'action') discardActionDraft.mutate(item.id);
          else discardDebtDraft.mutate(item.id);
        } else if (record.kind === 'action') {
          // Confirmed on its card: there is nothing here to take back, the card
          // only leaves the list.
        } else if (record.kind === 'movement') {
          deleteMovement.mutate(record.movementId, { onError: failed });
        } else if (record.kind === 'debt') {
          deleteDebt.mutate(record.debtId, { onError: failed });
        } else {
          removeDebtPayment.mutate(
            { id: record.debtId, paymentId: record.movementId },
            { onError: failed },
          );
        }
      }
      store.removeItems(ids);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },
    [
      deleteDebt,
      deleteMovement,
      discardActionDraft,
      discardDebtDraft,
      discardDraft,
      removeDebtPayment,
      t,
    ],
  );

  /** Closing the screen mid-listen throws the words away — unless «Listo» sent them. */
  const abortIfListening = useCallback(() => {
    const status = speechRef.current.status;
    if (status === 'starting' || status === 'listening') {
      setDestination(null);
      speechRef.current.abort();
    }
  }, [setDestination]);

  // The clock next to the wave, running while any recording is on screen.
  const recording =
    hold !== 'idle' || speech.status === 'listening' || speech.status === 'starting';
  useEffect(() => {
    if (!recording) {
      setElapsed(0);
      return;
    }
    const started = Date.now();
    const timer = setInterval(() => setElapsed((Date.now() - started) / 1000), 250);
    return () => clearInterval(timer);
  }, [recording]);

  // The mic opening is the go signal: a tick in the hand says «talk now».
  const listening = speech.status === 'listening';
  useEffect(() => {
    if (listening) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [listening]);

  return {
    hold,
    startHold,
    armCancel,
    endHold,
    startListening,
    finishListening,
    cancelListening,
    abortIfListening,
    text,
    setText,
    submitTyped,
    elapsed,
    reviewBusy,
    inlineError,
    setInlineError,
    updateItem,
    answerDebt,
    answerAction,
    undo,
    /** The words as they are recognised. */
    transcript: speech.transcript,
    /** True only once the recognizer has really opened the mic. */
    listening,
    /** Asked for, not open yet: «un momento». */
    warming: speech.status === 'starting',
    speechBusy: speech.status !== 'idle',
    /** 0..1 input volume — the wave and the rings follow it. */
    level: speech.level,
    /** Which capture the recorder in the review belongs to. */
    recordingInReview: listeningFor === 'review' && speech.status !== 'idle',
  };
}

export type QuickCapture = ReturnType<typeof useQuickCapture>;
