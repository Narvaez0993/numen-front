/**
 * How detected payments show up on Home: the line, the bell's number and the
 * row in the notices sheet. All three must agree, and none may appear when
 * there is nothing to review.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { HomeHeader } from '@/modules/home/presentation/components/HomeHeader';
import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { buildNotices } from '../../../domain';
import { DetectedBar } from '../DetectedBar';
import { NoticesSheet } from '../NoticesSheet';

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

const notices = buildNotices({
  today: '2026-12-15',
  payments: [{ name: 'Rappi' }, { name: 'Crepes & Waffles' }, { name: 'Uber' }],
  caps: [{ name: 'Domicilios', tone: 'over' }],
  charges: [{ subscriptionId: 's1', name: 'Netflix', chargeOn: '2026-12-16' }],
  summaries: [],
});

describe('DetectedBar', () => {
  it('says how many payments wait and opens the review', () => {
    const onPress = jest.fn();
    render(
      <ThemeProvider>
        <DetectedBar count={3} onPress={onPress} />
      </ThemeProvider>,
    );
    fireEvent.press(screen.getByText('3 pagos de tu banco por revisar'));
    expect(onPress).toHaveBeenCalled();
  });

  it('is not there when nothing waits', () => {
    render(
      <ThemeProvider>
        <DetectedBar count={0} onPress={jest.fn()} />
      </ThemeProvider>,
    );
    expect(screen.queryByTestId('detected-bar')).toBeNull();
  });
});

describe('HomeHeader bell', () => {
  it('carries the number of notices', () => {
    render(
      <ThemeProvider>
        <HomeHeader
          name="Vale"
          notices={3}
          onBellPress={jest.fn()}
          unseenSummaries={false}
          onSummariesPress={jest.fn()}
        />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('Avisos: 3 sin ver')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
  });
});

describe('NoticesSheet', () => {
  const sheet = (onReview = jest.fn(), onOpen = jest.fn()) =>
    render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <ThemeProvider>
          <NoticesSheet
            visible
            notices={notices}
            seen={[]}
            today="2026-12-15"
            onReview={onReview}
            onOpen={onOpen}
            onClose={jest.fn()}
          />
        </ThemeProvider>
      </SafeAreaProvider>,
    );

  it('lists the payments as one more row, with its button', () => {
    const onReview = jest.fn();
    sheet(onReview);
    expect(screen.getByText('3 pagos por revisar')).toBeTruthy();
    expect(screen.getByText('Rappi, Crepes & Waffles y uno más')).toBeTruthy();
    fireEvent.press(screen.getByText('Revisar'));
    expect(onReview).toHaveBeenCalled();
  });

  it('lists the other notices and opens the one tapped', () => {
    const onOpen = jest.fn();
    sheet(jest.fn(), onOpen);
    expect(screen.getByText('Netflix se cobra mañana')).toBeTruthy();
    fireEvent.press(screen.getByText('Domicilios se pasó del tope'));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ kind: 'cap_over' }));
  });
});
