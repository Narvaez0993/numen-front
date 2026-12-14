/**
 * What a sheet does with the keyboard. At rest it keeps the safe area at its bottom
 * edge. Riding above the keyboard it pays for the whole keyboard and for nothing
 * else: the two platforms disagree about that safe area once the panel has moved,
 * and counting on it left the save button half behind the keys on Android.
 */
import { act, render, screen } from '@testing-library/react-native';
import { Keyboard, Platform, Text } from 'react-native';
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

  it('clears the keyboard when it is pinned to a top, too', () => {
    const { panel, safeArea } = mount({ keyboardInset: 291 });

    expect(panel).toHaveStyle({ top: SHEET_TOP.amount, paddingBottom: 291 });
    expect(safeArea.props.edges).toEqual([]);
  });

  it('clears the keyboard for a sheet that never asked', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const listeners: Record<string, (event: unknown) => void> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      event: string,
      listener: (event: unknown) => void,
    ) => {
      listeners[event] = listener;
      return { remove: jest.fn() };
    }) as unknown as typeof Keyboard.addListener);

    const { panel } = mount({});
    act(() =>
      listeners.keyboardWillShow?.({ endCoordinates: { height: 336, screenY: 464 } }),
    );

    expect(panel).toHaveStyle({ paddingBottom: 336 });
    jest.restoreAllMocks();
  });

  it('hands the window to whoever measures it, never the panel', () => {
    const onLayout = jest.fn();
    const { panel } = mount({ fitContent: true, onLayout });

    // A panel sized to its content gets shorter for its own reasons. Measured
    // there, that read as «the window resized» and the sheet sank under the keys.
    expect(panel.props.onLayout).toBeUndefined();
    expect(screen.getByTestId('sheet-window').props.onLayout).toBeDefined();
  });
});
