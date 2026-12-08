import { useMemo } from 'react';

import { useMovements } from '@/modules/movements/presentation/hooks/useMovements';
import { addDays, toIsoDate } from '@/shared/presentation/utils/dates';

import { buildCaptureMemory, type CaptureMemory } from '../utils/captureMemory';

/** Three months is long enough to know someone's habits and short enough that
 *  a card they closed last year does not keep coming back as «the usual». */
const LOOKBACK_DAYS = 90;
const LOOKBACK_LIMIT = 300;

/** The person's recent movements, read as habits. See `captureMemory`. */
export function useCaptureMemory(): CaptureMemory {
  const today = useMemo(() => toIsoDate(new Date()), []);
  const movements = useMovements({
    from: addDays(today, -LOOKBACK_DAYS),
    to: today,
    limit: LOOKBACK_LIMIT,
  });
  return useMemo(() => buildCaptureMemory(movements.data ?? []), [movements.data]);
}
