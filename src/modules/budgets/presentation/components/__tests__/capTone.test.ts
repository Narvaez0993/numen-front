import { buildTheme } from '@/shared/presentation/theme/tokens';

import { toneColor } from '../capTone';

describe('Topes · «se pasó» y «va rápido» no se confunden', () => {
  it.each(['dark', 'light'] as const)('paints over and fast apart in %s mode', (mode) => {
    const theme = buildTheme(mode);

    expect(toneColor(theme, 'fast')).not.toBe(toneColor(theme, 'over'));
  });

  it('keeps the approved peach for fast in dark mode', () => {
    const theme = buildTheme('dark');

    expect(toneColor(theme, 'fast')).toBe(theme.colors.accentCoralSoft);
  });
});
