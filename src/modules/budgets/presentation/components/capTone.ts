import type { Theme } from '@/shared/presentation/theme/tokens';

import type { CapTone } from '../utils/caps';

/**
 * The one place a tone becomes a colour. Colour is only spent when something is wrong:
 * coral for over, its soft peach for «fast», and the quiet accent for everything else —
 * so the row that matters is findable without reading any of them.
 */
export function toneColor(theme: Theme, tone: CapTone): string {
  if (tone === 'over') return theme.colors.accentCoral;
  if (tone === 'fast') return theme.colors.accentCoralSoft;
  return theme.palette.acc;
}
