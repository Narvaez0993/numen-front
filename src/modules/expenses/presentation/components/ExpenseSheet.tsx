import { useCaptureFabTip } from '@/shared/presentation/hooks/useCaptureFab';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';

import { useAccounts } from '@/modules/accounts/presentation/hooks/useAccounts';
import { ActionDraftCard } from '@/modules/assistant/presentation/components/ActionDraftCard';
import { DebtDraftCard } from '@/modules/assistant/presentation/components/DebtDraftCard';
import { useConfirmDraft } from '@/modules/assistant/presentation/hooks/useAssistantMutations';
import {
  overridesFromMovement,
  prefillFromDraft,
} from '@/modules/assistant/presentation/utils/draftForm';
import { CategoryPicker } from '@/modules/categories/presentation/components/CategoryPicker';
import { useCategories } from '@/modules/categories/presentation/hooks/useCategories';
import {
  canCountInNextMonth,
  InvalidMovementError,
  nextMonthKey,
  type MovementField,
  type NewMovement,
  type SourceRef,
} from '@/modules/movements/domain';
import { useCreateMovement } from '@/modules/movements/presentation/hooks/useCreateMovement';
import { useMovementCatalogs } from '@/modules/movements/presentation/hooks/useMovementCatalogs';
import {
  countsInLabel,
  countsInSavedLine,
} from '@/modules/movements/presentation/utils/countsIn';
import { DatePickerSheet } from '@/shared/presentation/components';
import { ChooseSheet } from '@/shared/presentation/components/ChooseSheet';
import { useFloatingTabBarClearance } from '@/shared/presentation/components/GlassTabBar';
import { useUpdateMovement } from '@/modules/movements/presentation/hooks/useMovementMutations';
import { FromPickerSheet } from '@/modules/accounts/presentation/components/FromPickerSheet';
import { useBudgets } from '@/modules/budgets/presentation/hooks/useBudgets';
import { useCapRows } from '@/modules/budgets/presentation/hooks/useCapRows';
import { touchedByAll } from '@/modules/budgets/presentation/utils/caps';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { capitalized, dayLabel, toIsoDate } from '@/shared/presentation/utils/dates';
import { isOnline } from '@/shared/presentation/network/connectivity';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import { useCaptureMemory } from '../hooks/useCaptureMemory';
import { useQuickCapture, type ItemChange } from '../hooks/useQuickCapture';
import {
  nextResultId,
  useExpenseSheetStore,
  type CaptureItem,
} from '../stores/useExpenseSheetStore';
import { useOutboxStore } from '../stores/useOutboxStore';
import { queueMovement } from '../utils/outboxCapture';
import { pickResultAlert, type ResultAlert } from '../utils/resultAlert';

import { CaptureFab } from './CaptureFab';
import { CaptureTip } from './CaptureTip';
import {
  CaptureScreen,
  type CaptureMode,
  type DetectedCardModel,
  type ReviewHeadline,
} from './CaptureScreen';
import { CorrectSheet } from './CorrectSheet';
import { HoldOverlay } from './HoldOverlay';
import { ManualSheet } from './ManualSheet';
import { ResultCard, type ResultCardModel } from './ResultCard';

/** Which inline picker a chip opened, and for which card. */
type OpenPicker = { item: string; field: 'category' | 'source' | 'date' } | null;

const refKey = (ref: SourceRef) => `${ref.type}:${ref.id}`;
const parseRef = (key: string): SourceRef => {
  const [type, ...rest] = key.split(':');
  return { type: type as SourceRef['type'], id: rest.join(':') };
};

type Props = {
  /** The + lives here, so it shares the capture's one microphone. Off on the
   *  chat, where typing is the whole screen. */
  showFab?: boolean;
};

/**
 * Everything a capture is, mounted once under the tabs: the + that listens, the
 * overlay of a held +, the card that reports what was saved, the screen that
 * listens, types or reads back, and the form for doing it by hand.
 */
export function ExpenseSheet({ showFab = false }: Props) {
  const { t, i18n } = useTranslation();
  const currency = useCurrencyStore((s) => s.currency);
  const language = i18n.language.startsWith('en') ? 'en' : 'es';
  const today = useMemo(() => toIsoDate(new Date()), []);
  const budgetsSnapshot = useBudgets(today);
  const capRows = useCapRows(budgetsSnapshot.data);
  const clearance = useFloatingTabBarClearance();
  const markTipSeen = useCaptureFabTip((state) => state.markSeen);
  const fabBottom = clearance + 4;

  const open = useExpenseSheetStore((s) => s.open);
  const flow = useExpenseSheetStore((s) => s.flow);
  const autoListen = useExpenseSheetStore((s) => s.autoListen);
  const initialType = useExpenseSheetStore((s) => s.initialType);
  const editing = useExpenseSheetStore((s) => s.editing);
  const phrase = useExpenseSheetStore((s) => s.phrase);
  const retype = useExpenseSheetStore((s) => s.retype);
  const storeError = useExpenseSheetStore((s) => s.error);
  const items = useExpenseSheetStore((s) => s.items);
  const notice = useExpenseSheetStore((s) => s.notice);
  const result = useExpenseSheetStore((s) => s.result);
  const openSheet = useExpenseSheetStore((s) => s.openSheet);
  const openReview = useExpenseSheetStore((s) => s.openReview);
  const openRetype = useExpenseSheetStore((s) => s.openRetype);
  const closeSheet = useExpenseSheetStore((s) => s.closeSheet);
  const setFlow = useExpenseSheetStore((s) => s.setFlow);
  const setResult = useExpenseSheetStore((s) => s.setResult);

  const capture = useQuickCapture();
  const catalogs = useMovementCatalogs();
  const categories = useCategories();
  const memory = useCaptureMemory();
  const accounts = useAccounts();
  const router = useRouter();
  const createMovement = useCreateMovement();
  const confirmDraft = useConfirmDraft(today);
  const updateMovement = useUpdateMovement();

  const [manualError, setManualError] = useState<string | null>(null);
  // A field the API refused, for the manual form to point at (HU-13).
  const [rejectedField, setRejectedField] = useState<MovementField | null>(null);
  const [correcting, setCorrecting] = useState<string | null>(null);
  const [picker, setPicker] = useState<OpenPicker>(null);
  /** The chip each card's last correction changed — it keeps the accent. */
  const [changed, setChanged] = useState<Record<string, string>>({});
  /** Between the tap and the mic answering: drawn as listening already, so the
   *  keyboard never flashes up for the instant before the recorder. */
  const [opening, setOpening] = useState(false);

  // The capture screen and the manual sheet are SIBLING Modals, and iOS only
  // presents one once the other has left the screen. So the one coming in waits
  // for the one going out to report itself gone. No timer: a delay is a race.
  const [captureUp, setCaptureUp] = useState(false);
  const [manualUp, setManualUp] = useState(false);
  const waits = Platform.OS === 'ios';
  const captureVisible = open && flow !== 'manual' && !(waits && manualUp);
  const manualVisible = open && flow === 'manual' && !(waits && captureUp);

  useEffect(() => {
    if (captureVisible) setCaptureUp(true);
  }, [captureVisible]);

  useEffect(() => {
    if (manualVisible) setManualUp(true);
  }, [manualVisible]);

  // Every opening starts clean, except a retype, which brings its words back.
  const { setText, setInlineError, startListening } = capture;
  useEffect(() => {
    if (!open) return;
    setManualError(null);
    setRejectedField(null);
    setChanged({});
    if (retype !== null) {
      setText(retype);
      setInlineError(storeError);
      useExpenseSheetStore.setState({ retype: null });
      return;
    }
    setText('');
    setInlineError(null);
    // Only on opening: `retype` and the error are read once, there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Tapping the + means «I am about to say something»: the mic is already on.
  useEffect(() => {
    if (!captureVisible || !autoListen) return;
    useExpenseSheetStore.setState({ autoListen: false });
    setOpening(true);
    void startListening('background').finally(() => setOpening(false));
  }, [autoListen, captureVisible, startListening]);

  const mode: CaptureMode =
    flow === 'review' ? 'review' : flow === 'recording' || opening ? 'listen' : 'type';

  const close = () => {
    capture.abortIfListening();
    closeSheet();
  };

  // ── Names for what was saved ───────────────────────────────────────────

  const day = (iso: string) =>
    capitalized(
      dayLabel(iso, today, language, {
        today: t('movements.days.today'),
        yesterday: t('movements.days.yesterday'),
      }),
    );
  const categoryName = (id: string | null) =>
    id !== null ? (catalogs.categoryById[id]?.name ?? null) : null;
  const sourceName = (ref: SourceRef | null) =>
    ref !== null ? (catalogs.sourceById[ref.id]?.name ?? null) : null;
  const signed = (item: CaptureItem) =>
    `${item.incoming ? '+' : item.type === 'transfer' ? '' : '−'}${formatMoney(item.amount, currency)}`;
  const debtLabel = (item: CaptureItem) =>
    item.debtDraft?.kind === 'payment'
      ? t('assistant.debtDraft.paymentPill')
      : t(`assistant.debtDraft.direction.${item.debtDraft?.direction ?? 'incoming'}`);

  const sameKind = (list: CaptureItem[]) => {
    const expenses = list.every(
      (item) => item.kind === 'movement' && item.type === 'expense',
    );
    const incomes = list.every(
      (item) => item.kind === 'movement' && item.type === 'income',
    );
    const total = list.reduce((sum, item) => sum + item.amount, 0);
    return { expenses, incomes, total };
  };

  // The one cap worth a word after a save, read off the snapshot the save already
  // invalidated — so it is the cap AFTER this expense, and it fills in a beat after
  // «Deshacer» appears. Caps that are fine say nothing.
  const resultAlert = (own: CaptureItem[]): ResultAlert | null => {
    const snapshot = budgetsSnapshot.data;
    if (!snapshot) return null;
    const movements = own
      .filter((item) => item.kind === 'movement' && item.record !== null)
      .map((item) => ({
        type: item.type,
        categoryId: item.categoryId,
        pocketId: item.pocketId,
        source: item.source ?? { type: 'goal' as const, id: '' },
        occurredOn: item.occurredOn,
      }));
    const ids = new Set(touchedByAll(snapshot, movements).map((cap) => cap.id));
    return pickResultAlert(
      capRows
        .filter((row) => ids.has(row.id))
        .map((row) => ({ name: row.name, tone: row.status.tone })),
    );
  };

  const resultModel = ((): ResultCardModel | null => {
    if (result === null) return null;
    if (result.phase === 'thinking') return { phase: 'thinking', phrase: result.phrase };
    if (result.phase === 'hint') return { phase: 'hint', title: result.message };
    if (result.phase === 'queued') {
      return {
        phase: 'queued',
        title: t('outbox.queued.title'),
        detail: result.detail,
        meta: t('outbox.queued.body'),
      };
    }
    if (result.phase === 'failed') {
      return {
        phase: 'failed',
        title: result.message,
        meta: `«${result.phrase}»`,
        action:
          result.next === 'manual'
            ? t('expenses.quick.result.byHand')
            : t('expenses.quick.result.write'),
      };
    }
    const own = items.filter((item) => item.captureId === result.id);
    if (own.length === 0) return null;
    const descriptions = own.map((item) => item.description).join(', ');
    if (result.phase === 'incomplete') {
      const waiting = own.filter((item) => item.record === null);
      return {
        phase: 'incomplete',
        title: waiting.every((item) => item.kind === 'action')
          ? t('expenses.quick.result.toConfirm')
          : t('expenses.quick.result.missing', { count: waiting.length }),
        meta: descriptions,
      };
    }
    const alert = resultAlert(own);
    const only = own.length === 1 ? own[0] : undefined;
    if (only !== undefined) {
      return {
        phase: 'saved',
        alert,
        title: result.fromOutbox
          ? t('outbox.result.saved', { count: 1 })
          : only.description,
        amount: signed(only),
        income: only.incoming,
        // A marked income says where it went, and a tap there takes it back.
        nextMonth:
          only.type === 'income' && only.countsIn !== null
            ? countsInSavedLine(t, language, only.countsIn, only.countsInRemembered)
            : null,
      };
    }
    const { expenses, incomes, total } = sameKind(own);
    return {
      phase: 'saved',
      alert,
      title: t(
        result.fromOutbox
          ? 'outbox.result.saved'
          : expenses
            ? 'expenses.quick.result.savedExpenses'
            : incomes
              ? 'expenses.quick.result.savedIncomes'
              : 'expenses.quick.result.savedMixed',
        { count: own.length },
      ),
      amount: expenses
        ? `−${formatMoney(total, currency)}`
        : incomes
          ? `+${formatMoney(total, currency)}`
          : '',
      income: incomes,
    };
  })();

  const handleResultOpen = () => {
    if (result === null) return;
    if (result.phase === 'saved' || result.phase === 'incomplete') {
      openReview();
      return;
    }
    if (result.phase === 'failed') {
      if (result.next === 'manual') openSheet('manual', 'expense');
      else openRetype(result.phrase, result.message);
    }
  };

  const handleResultUndo = () => {
    if (result === null) return;
    // Still only on the phone: undoing is taking it out of the outbox.
    if (result.phase === 'queued') {
      useOutboxStore.getState().remove(result.entryId);
      setResult(null);
      return;
    }
    capture.undo(
      items.filter((item) => item.captureId === result.id).map((item) => item.id),
    );
    setResult(null);
  };

  /** «Va a diciembre» tapped: the income goes back to its own month. */
  const handleResultUnmark = () => {
    if (result === null) return;
    const marked = items.find(
      (item) => item.captureId === result.id && item.countsIn !== null,
    );
    if (marked) capture.updateItem(marked.id, { countsIn: null }, null);
  };

  const dismissResult = (id: number) => {
    if (useExpenseSheetStore.getState().result?.id === id) setResult(null);
  };

  // ── The review ─────────────────────────────────────────────────────────

  const pendingItems = items.filter((item) => item.record === null);
  const pendingCount = pendingItems.length;
  const headline: ReviewHeadline | null = (() => {
    if (items.length === 0) return null;
    if (pendingCount > 0) {
      return {
        tone: 'incomplete',
        label: pendingItems.every((item) => item.kind === 'action')
          ? t('expenses.quick.result.toConfirm')
          : t('expenses.quick.review.missing', { count: pendingCount }),
      };
    }
    // A confirmed action is not a movement: it does not count as one.
    const money = items.filter((item) => item.kind !== 'action');
    if (money.length === 0) {
      return { tone: 'saved', label: t('expenses.quick.review.actionsDone') };
    }
    const { expenses, incomes, total } = sameKind(money);
    return {
      tone: 'saved',
      label: expenses
        ? t('expenses.quick.review.savedExpenses', {
            count: money.length,
            total: formatMoney(total, currency),
          })
        : incomes
          ? t('expenses.quick.review.savedIncomes', {
              count: money.length,
              total: formatMoney(total, currency),
            })
          : t('expenses.quick.review.savedMixed', { count: money.length }),
    };
  })();

  const change = (
    item: CaptureItem,
    chip: string,
    next: ItemChange,
    from: string | null,
    to: string | null,
  ) => {
    setChanged((current) => ({ ...current, [item.id]: chip }));
    const note =
      to === null
        ? null
        : from !== null && from !== to
          ? t('expenses.quick.changed', { from, to })
          : t('expenses.quick.changedTo', { to });
    capture.updateItem(item.id, next, note);
  };

  const pocketName = (id: string | null) =>
    id
      ? ((accounts.data?.accounts ?? [])
          .flatMap((account) => account.pockets)
          .find((pocket) => pocket.id === id)?.name ?? null)
      : null;

  const sourceOptions = useMemo(
    () => [
      ...(accounts.data?.accounts ?? []).map((account) => ({
        value: refKey({ type: 'account', id: account.id }),
        label: account.name,
      })),
      ...(accounts.data?.creditCards ?? []).map((card) => ({
        value: refKey({ type: 'credit_card', id: card.id }),
        label: card.name,
      })),
    ],
    [accounts.data],
  );
  // A first-time user has nowhere to take the money from yet: the chip leads to
  // adding the account instead of opening an empty list.
  const noAccounts = accounts.data !== undefined && sourceOptions.length === 0;
  const addAccount = () => {
    closeSheet();
    router.push('/accounts');
  };

  const cards: DetectedCardModel[] = items.map((item) => {
    const base = {
      id: item.id,
      title: item.description,
      amount: formatMoney(item.amount, currency),
      sign: item.incoming ? '+' : item.type === 'transfer' ? '' : '−',
      income: item.incoming,
      note: item.note,
      problem:
        noAccounts && item.source === null && item.kind === 'movement'
          ? t('expenses.quick.problem.noAccount')
          : item.problem,
      fresh: item.fresh,
      onEdit: () => setCorrecting(item.id),
    };

    if (item.kind === 'action' && item.actionDraft) {
      // Its own card before and after the yes: once confirmed it stays to say
      // what was done, since an action has no amount or chips to show for itself.
      return {
        ...base,
        onEdit: () => undefined,
        chips: [],
        replacement: (
          <ActionDraftCard
            actionDraft={item.actionDraft}
            today={today}
            onConfirm={(overrides) => capture.answerAction(item.id, overrides)}
            onDiscard={() => capture.undo([item.id])}
          />
        ),
      };
    }

    if (item.kind === 'debt') {
      if (item.record === null && item.debtDraft !== null) {
        return {
          ...base,
          chips: [],
          replacement: (
            <DebtDraftCard
              debtDraft={item.debtDraft}
              today={today}
              onConfirm={(overrides) => capture.answerDebt(item.id, overrides)}
              onDiscard={() => capture.undo([item.id])}
            />
          ),
        };
      }
      return {
        ...base,
        // A saved debt is corrected by undoing it: its account moved money
        // through a loan, and that is not a chip's business.
        onEdit: () => undefined,
        chips: [
          { key: 'kind', label: debtLabel(item), fixed: true },
          ...(sourceName(item.source) !== null
            ? [{ key: 'source', label: sourceName(item.source) ?? '', fixed: true }]
            : []),
        ],
      };
    }

    const marked = changed[item.id];
    // A saved income at the end of its month (or already marked) can be moved to
    // the next one from here too — the same switch as the form's.
    const markable =
      item.type === 'income' &&
      item.record !== null &&
      (item.countsIn !== null || canCountInNextMonth(item.type, item.occurredOn));
    return {
      ...base,
      chips: [
        ...(item.type === 'transfer'
          ? []
          : [
              {
                key: 'category',
                label:
                  categoryName(item.categoryId) ?? t('expenses.capture.chip.category'),
                changed: marked === 'category',
                onPress: () => setPicker({ item: item.id, field: 'category' }),
              },
            ]),
        {
          key: 'source',
          label:
            pocketName(item.pocketId) ??
            sourceName(item.source) ??
            t(noAccounts ? 'expenses.quick.addAccount' : 'expenses.capture.chip.source'),
          changed: marked === 'source',
          missing: item.source === null,
          onPress: noAccounts
            ? addAccount
            : () => setPicker({ item: item.id, field: 'source' }),
        },
        {
          key: 'date',
          label: day(item.occurredOn),
          changed: marked === 'date',
          onPress: () => setPicker({ item: item.id, field: 'date' }),
        },
        ...(markable
          ? [
              {
                key: 'countsIn',
                label: countsInLabel(
                  t,
                  item.countsIn ?? item.occurredOn.slice(0, 7),
                  language,
                ),
                changed: item.countsIn !== null,
                onPress: () =>
                  capture.updateItem(
                    item.id,
                    {
                      countsIn:
                        item.countsIn !== null ? null : nextMonthKey(item.occurredOn),
                    },
                    null,
                  ),
              },
            ]
          : []),
      ],
    };
  });

  const pickedItem = items.find((item) => item.id === picker?.item) ?? null;
  const pickedFlow = pickedItem?.type === 'income' ? 'income' : 'expense';
  const pickedCategories = useMemo(
    () => (categories.data ?? []).filter((category) => category.flow === pickedFlow),
    [categories.data, pickedFlow],
  );
  const correctingItem = items.find((item) => item.id === correcting) ?? null;

  // ── By hand ───────────────────────────────────────────────────────────

  /** No signal: the form's movement is kept on the phone, and the sheet closes on it. */
  const queueOffline = (movement: NewMovement, idempotencyKey: string) => {
    const entryId = queueMovement(movement, idempotencyKey);
    if (entryId === null) return false;
    closeSheet();
    useExpenseSheetStore.getState().setResult({
      id: nextResultId(),
      phase: 'queued',
      detail: `${movement.description} · ${formatMoney(movement.amount, currency)}`,
      entryId,
    });
    return true;
  };

  const handleSaveManual = (movement: NewMovement) => {
    setManualError(null);
    setRejectedField(null);
    // Read before the save lands in the history: a mark the same words had last
    // time is memory's, and the pill says so.
    const countsIn = movement.countsIn ?? null;
    const remembered = countsIn !== null && memory.marksNextMonth(movement.description);
    const landed = (movementId: string) => {
      const id = nextResultId();
      const store = useExpenseSheetStore.getState();
      store.setPhrase(null);
      store.setNotice(null);
      store.setItems([
        {
          id: movementId,
          captureId: id,
          kind: 'movement',
          movementDraft: null,
          debtDraft: null,
          type: movement.type,
          incoming: movement.type === 'income',
          description: movement.description,
          amount: movement.amount,
          categoryId: movement.categoryId,
          source: movement.source,
          pocketId: movement.pocketId ?? null,
          occurredOn: movement.occurredOn,
          countsIn,
          countsInRemembered: remembered,
          record: { kind: 'movement', movementId },
          problem: null,
          note: null,
          fresh: false,
        },
      ]);
      closeSheet();
      store.setResult({ id, phase: 'saved' });
    };

    if (editing !== null) {
      // Editing an agent draft: the form's picture confirms THROUGH the draft, so
      // it settles as `confirmed` instead of leaving a pending twin.
      confirmDraft.mutate(
        { draftId: editing.id, overrides: overridesFromMovement(movement) },
        {
          onSuccess: (done) => {
            landed(done.movementId);
            // A draft's confirmation has no pocket and no month-end mark in it: what
            // the user chose in the form goes on right after, as an edit of the
            // movement just created.
            if (movement.pocketId || countsIn !== null) {
              updateMovement.mutate({
                id: done.movementId,
                patch: {
                  ...(movement.pocketId ? { pocketId: movement.pocketId } : {}),
                  ...(countsIn !== null ? { countsIn } : {}),
                },
              });
            }
          },
          onError: () => setManualError(t('expenses.toast.saveFailed')),
        },
      );
      return;
    }
    // A key per attempt: a retried request returns the original movement
    // instead of charging the user twice. The outbox keeps this very key.
    const idempotencyKey = `${movement.occurredOn}-${Date.now()}`;
    if (!isOnline() && queueOffline(movement, idempotencyKey)) return;
    createMovement.mutate(
      { movement, idempotencyKey },
      {
        onSuccess: (created) => landed(created.id),
        onError: (failure) => {
          if (failure instanceof InvalidMovementError && failure.field !== null) {
            setRejectedField(failure.field);
            return;
          }
          // The failed request is what told the app it is offline.
          if (!isOnline() && queueOffline(movement, idempotencyKey)) return;
          setManualError(t('expenses.toast.saveFailed'));
        },
      },
    );
  };

  return (
    <>
      {resultModel !== null && result !== null && !open && capture.hold === 'idle' ? (
        <ResultCard
          key={result.id}
          id={result.id}
          model={resultModel}
          bottom={showFab ? fabBottom + 72 : clearance + 8}
          onOpen={handleResultOpen}
          onUndo={handleResultUndo}
          onUnmark={handleResultUnmark}
          onDismiss={() => dismissResult(result.id)}
        />
      ) : null}

      {capture.hold !== 'idle' ? (
        <HoldOverlay
          cancel={capture.hold === 'cancel'}
          warming={!capture.listening}
          transcript={capture.transcript}
          level={capture.level}
          elapsed={capture.elapsed}
          fabBottom={fabBottom}
        />
      ) : null}

      {showFab && capture.hold === 'idle' && !open && result === null ? (
        <CaptureTip fabBottom={fabBottom} />
      ) : null}

      {showFab ? (
        <CaptureFab
          bottom={fabBottom}
          hold={capture.hold}
          onTap={() => {
            markTipSeen();
            openSheet();
          }}
          onHoldStart={() => {
            markTipSeen();
            capture.startHold();
          }}
          onCancelArmed={capture.armCancel}
          onHoldEnd={capture.endHold}
        />
      ) : null}

      <CaptureScreen
        visible={captureVisible}
        onClosed={() => setCaptureUp(false)}
        mode={mode}
        onClose={close}
        onFillByHand={() => {
          capture.abortIfListening();
          setFlow('manual');
        }}
        warming={opening || capture.warming}
        transcript={capture.transcript}
        level={capture.level}
        elapsed={capture.elapsed}
        onDone={capture.finishListening}
        onCancelListening={capture.cancelListening}
        text={capture.text}
        onChangeText={capture.setText}
        onSend={(typed) =>
          capture.submitTyped(mode === 'review' ? 'review' : 'background', typed)
        }
        onStartRecording={() =>
          void capture.startListening(mode === 'review' ? 'review' : 'background')
        }
        error={capture.inlineError}
        headline={headline}
        phrase={phrase}
        notice={notice}
        cards={cards}
        busy={capture.reviewBusy}
        recordingInReview={capture.recordingInReview}
        undoLabel={t('expenses.quick.review.undoAll', { count: items.length })}
        onUndoAll={() => {
          capture.undo(items.map((item) => item.id));
          closeSheet();
        }}
        covered={picker !== null || correcting !== null}
        overlays={
          <>
            <CorrectSheet
              visible={correctingItem !== null}
              digits={String(correctingItem?.amount ?? 0)}
              description={correctingItem?.description ?? ''}
              currency={currency}
              sign={correctingItem?.incoming ? '+' : '−'}
              income={correctingItem?.incoming ?? false}
              onClose={() => setCorrecting(null)}
              onRemove={() => {
                if (correctingItem !== null) capture.undo([correctingItem.id]);
                setCorrecting(null);
              }}
              onDone={(next) => {
                if (correctingItem !== null) {
                  const amount = Number(next.digits || '0');
                  const description =
                    next.description.trim() || correctingItem.description;
                  if (
                    amount !== correctingItem.amount ||
                    description !== correctingItem.description
                  ) {
                    capture.updateItem(
                      correctingItem.id,
                      { amount, description },
                      amount !== correctingItem.amount
                        ? t('expenses.quick.changed', {
                            from: formatMoney(correctingItem.amount, currency),
                            to: formatMoney(amount, currency),
                          })
                        : null,
                    );
                  }
                }
                setCorrecting(null);
              }}
            />

            <CategoryPicker
              visible={picker?.field === 'category'}
              flow={pickedFlow}
              categories={pickedCategories}
              frequent={memory.categoryRanking(pickedFlow)}
              value={pickedItem?.categoryId ?? null}
              context={
                pickedItem !== null
                  ? t('categories.picker.context', {
                      amount: formatMoney(pickedItem.amount, currency),
                      description: pickedItem.description,
                    })
                  : null
              }
              onChange={(value) => {
                if (
                  value !== null &&
                  pickedItem !== null &&
                  value !== pickedItem.categoryId
                ) {
                  change(
                    pickedItem,
                    'category',
                    { categoryId: value },
                    categoryName(pickedItem.categoryId),
                    categoryName(value),
                  );
                }
              }}
              onClose={() => setPicker(null)}
            />

            {pickedItem?.type === 'expense' ? (
              <FromPickerSheet
                visible={picker?.field === 'source'}
                accounts={accounts.data?.accounts ?? []}
                cards={accounts.data?.creditCards ?? []}
                context={
                  pickedItem !== null
                    ? t('categories.picker.context', {
                        amount: formatMoney(pickedItem.amount, currency),
                        description: pickedItem.description,
                      })
                    : null
                }
                value={{ source: pickedItem.source, pocketId: pickedItem.pocketId }}
                onChange={(next) => {
                  if (next.source === null) return;
                  const sameSource =
                    pickedItem.source !== null &&
                    refKey(pickedItem.source) === refKey(next.source);
                  if (sameSource && pickedItem.pocketId === next.pocketId) return;
                  change(
                    pickedItem,
                    'source',
                    { source: next.source, pocketId: next.pocketId },
                    sourceName(pickedItem.source),
                    sourceName(next.source),
                  );
                }}
                onClose={() => setPicker(null)}
              />
            ) : (
              <ChooseSheet
                visible={picker?.field === 'source'}
                title={t('expenses.sheet.manualEntry.source')}
                options={sourceOptions}
                value={pickedItem?.source ? refKey(pickedItem.source) : null}
                onChange={(value: string) => {
                  if (pickedItem === null) return;
                  const next = parseRef(value);
                  if (pickedItem.source !== null && refKey(pickedItem.source) === value)
                    return;
                  change(
                    pickedItem,
                    'source',
                    { source: next, pocketId: null },
                    sourceName(pickedItem.source),
                    sourceName(next),
                  );
                }}
                onClose={() => setPicker(null)}
              />
            )}

            <DatePickerSheet
              visible={picker?.field === 'date'}
              value={pickedItem?.occurredOn ?? today}
              today={today}
              title={t('expenses.sheet.manualEntry.date')}
              language={language}
              onSelect={(value: string) => {
                if (pickedItem !== null && value !== pickedItem.occurredOn) {
                  change(
                    pickedItem,
                    'date',
                    {
                      occurredOn: value,
                      // A marked income keeps its mark only while the new date is
                      // still the end of a month; it then counts in the month after.
                      ...(pickedItem.countsIn !== null
                        ? {
                            countsIn: canCountInNextMonth(pickedItem.type, value)
                              ? nextMonthKey(value)
                              : null,
                          }
                        : {}),
                    },
                    day(pickedItem.occurredOn),
                    day(value),
                  );
                }
              }}
              onClose={() => setPicker(null)}
            />
          </>
        }
      />

      <ManualSheet
        visible={manualVisible}
        onClosed={() => setManualUp(false)}
        initialType={initialType}
        initialValues={editing !== null ? prefillFromDraft(editing) : undefined}
        onSave={handleSaveManual}
        onSpeak={() => useExpenseSheetStore.setState({ flow: 'entry', autoListen: true })}
        onClose={closeSheet}
        saving={createMovement.isPending || confirmDraft.isPending}
        errorMessage={manualError}
        rejectedField={rejectedField}
      />
    </>
  );
}
