/**
 * The month's header says two things a person asks of a month: how much came in
 * and how much went out. Not their difference.
 */

import { render, screen } from '@testing-library/react-native';

import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { MovementsHeader } from '../MovementsHeader';

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

it('shows what came in and what went out, each with its name', () => {
  render(
    <ThemeProvider>
      <MovementsHeader
        monthLabel="Diciembre"
        monthIn={3200000}
        monthOut={1008600}
        currency="COP"
      />
    </ThemeProvider>,
  );

  expect(screen.getByText('Diciembre')).toBeTruthy();
  expect(screen.getByLabelText(/^Entró .*3\.200\.000/)).toBeTruthy();
  expect(screen.getByLabelText(/^Salió .*1\.008\.600/)).toBeTruthy();
  expect(screen.queryByText('Neto')).toBeNull();
});
