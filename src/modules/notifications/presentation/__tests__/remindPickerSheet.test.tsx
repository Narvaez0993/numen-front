/** «¿Cuándo te aviso?»: five answers in a fixed order, one of them marked. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import type { RemindWhen } from '../../domain';
import { RemindPickerSheet } from '../components/RemindPickerSheet';

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

function show(props: Partial<React.ComponentProps<typeof RemindPickerSheet>> = {}) {
  const onChange = jest.fn<void, [RemindWhen]>();
  const onClose = jest.fn();
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider>
        <RemindPickerSheet
          visible
          value="day_before"
          onChange={onChange}
          onClose={onClose}
          {...props}
        />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  return { onChange, onClose };
}

const labels = () =>
  screen.getAllByRole('radio').map((option) => option.props.accessibilityLabel);

describe('RemindPickerSheet', () => {
  it('offers the five answers, closest to the payment first', () => {
    show();

    expect(screen.getByText('¿Cuándo te aviso?')).toBeTruthy();
    expect(labels()).toEqual([
      'El mismo día',
      'Un día antes',
      'Tres días antes',
      'Una semana antes',
      'No avisarme de este',
    ]);
    expect(
      screen.getByText('El día del pago siempre te pregunto si ya te cobraron.'),
    ).toBeTruthy();
  });

  it('marks the current answer and no other', () => {
    show({ value: 'three_days' });

    const checked = screen
      .getAllByRole('radio')
      .filter((option) => option.props.accessibilityState.checked);
    expect(checked.map((option) => option.props.accessibilityLabel)).toEqual([
      'Tres días antes',
    ]);
  });

  it('answers with the pick and closes', () => {
    const { onChange, onClose } = show();

    fireEvent.press(screen.getByRole('radio', { name: 'Una semana antes' }));

    expect(onChange).toHaveBeenCalledWith('week_before');
    expect(onClose).toHaveBeenCalled();
  });

  it('leaves silence out where an answer is required', () => {
    show({ allowNone: false });

    expect(labels()).toEqual([
      'El mismo día',
      'Un día antes',
      'Tres días antes',
      'Una semana antes',
    ]);
  });
});
