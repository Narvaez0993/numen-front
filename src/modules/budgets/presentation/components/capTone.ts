import type { Theme } from '@/shared/presentation/theme/tokens';

import type { CapTone } from '../utils/caps';

/**
 * The one place a tone becomes a colour. Colour is only spent when something is wrong:
 * coral for over, its soft peach for «fast», and the quiet accent for everything else —
 * so the row that matters is findable without reading any of them.
 *
 * In light mode the soft coral is nearly the same red as coral, so «fast» takes the
 * theme's amber there: over and fast stay two different colours in both modes.
 */
export function toneColor(theme: Theme, tone: CapTone): string {
  if (tone === 'over') return theme.colors.accentCoral;
  if (tone === 'fast')
    return theme.mode === 'light'
      ? theme.colors.accentAmber
      : theme.colors.accentCoralSoft;
  return theme.palette.acc;
}
