/**
 * The amount is shown once. The field that takes the typing sits on top of the
 * formatted number and must never be read: on Android a transparent text colour
 * counts as «no colour», so the raw digits («600000») showed in black beside the
 * «600.000» they were for.
 */
import { render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { AmountInput } from '../EntryParts';

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

afterEach(() => {
  jest.restoreAllMocks();
});

function mount(os: 'ios' | 'android') {
  jest.replaceProperty(Platform, 'OS', os);
  render(
    <ThemeProvider>
      <AmountInput digits="600000" onChangeDigits={jest.fn()} currency="COP" />
    </ThemeProvider>,
  );
  return screen.getByLabelText('Monto');
}

describe('the amount field', () => {
  it('shows the formatted amount and keeps the typing field out of sight on Android', () => {
    const field = mount('android');

    expect(screen.getByText('600.000')).toBeOnTheScreen();
    expect(field).toHaveStyle({ opacity: 0.02 });
    // Still there for the keyboard and for a screen reader.
    expect(field.props.value).toBe('600000');
    expect(field.props.accessibilityValue).toEqual({ text: '600.000' });
  });

  it('leaves the field as it was on iOS, where transparent text is transparent', () => {
    const field = mount('ios');

    expect(field).toHaveStyle({ color: 'transparent' });
    expect(field).not.toHaveStyle({ opacity: 0.02 });
  });
});
