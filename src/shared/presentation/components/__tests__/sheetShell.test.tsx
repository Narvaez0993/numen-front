/**
 * What a sheet does with the keyboard. At rest it keeps the safe area at its bottom
 * edge. Riding above the keyboard it pays for the whole keyboard and for nothing
 * else: the two platforms disagree about that safe area once the panel has moved,
 * and counting on it left the save button half behind the keys on Android.
 */
import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { SHEET_TOP, SheetShell } from '../SheetShell';

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function mount(props: Partial<React.ComponentProps<typeof SheetShell>>) {
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 360, height: 800 },
        insets: { top: 24, left: 0, right: 0, bottom: 16.5 },
      }}
    >
      <ThemeProvider>
        <SheetShell visible onClose={jest.fn()} {...props}>
          <Text>Guardar tope</Text>
        </SheetShell>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  return {
    panel: screen.getByTestId('sheet-panel'),
    safeArea: screen.UNSAFE_getByType(SafeAreaView),
  };
}

describe('a sheet and the keyboard', () => {
  it('keeps the safe area at its bottom edge while the keyboard is down', () => {
    const { panel, safeArea } = mount({ fitContent: true });

    expect(safeArea.props.edges).toEqual(['bottom']);
    expect(panel).toHaveStyle({ paddingBottom: 0 });
  });

  it('pays for the whole keyboard, and only for it, while it is up', () => {
    const { panel, safeArea } = mount({ fitContent: true, keyboardInset: 291 });

    expect(panel).toHaveStyle({ paddingBottom: 291 });
    expect(safeArea.props.edges).toEqual([]);
  });

  it('stays where the design pins it when it does not size to its content', () => {
    const { panel, safeArea } = mount({ keyboardInset: 291 });

    expect(panel).toHaveStyle({ top: SHEET_TOP.amount });
    expect(panel).not.toHaveStyle({ paddingBottom: 291 });
    expect(safeArea.props.edges).toEqual(['bottom']);
  });
});
