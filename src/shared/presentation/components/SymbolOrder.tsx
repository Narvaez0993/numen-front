import type { ReactNode } from 'react';

import type { CurrencyCode } from '@/shared/domain';

import { symbolTrails } from '../utils/formatMoney';

type Props = {
  /** Defaults to the home currency, like the formatter. */
  currency?: CurrencyCode;
  /** The symbol as this figure draws it: small and light beside the number. */
  symbol: ReactNode;
  /** The number. */
  children: ReactNode;
};

/**
 * Puts a figure's own symbol on the side its currency writes it: «$ 1.234» but
 * «1.234,50 €».
 *
 * The big figures draw the symbol as a separate, smaller text, so the formatter
 * cannot place it for them. This is the one place that decides the order; it
 * adds no view of its own, so the row around it lays out exactly as before.
 */
export function SymbolOrder({ currency, symbol, children }: Props) {
  return symbolTrails(currency) ? (
    <>
      {children}
      {symbol}
    </>
  ) : (
    <>
      {symbol}
      {children}
    </>
  );
}
