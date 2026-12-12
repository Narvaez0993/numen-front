/**
 * Home's two doors to the agent's stories: the ring in the header and the
 * compact notice in place of the hero's sentence.
 *
 * What is worth pinning is that they part ways on the ×: dismissing hides the
 * notice for good, but the ring stays lit until the story is OPENED — the × says
 * «not here», never «I saw it».
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { corteV2 } from '@/modules/assistant/infrastructure/__fixtures__/corteV2';
import { weekV2 } from '@/modules/assistant/infrastructure/__fixtures__/weekV2';
import type { AgentFeed, AgentOutput } from '@/modules/assistant/domain/types/AgentFeed';
import { SummaryNotice } from '@/modules/assistant/presentation/components/feed/SummaryNotice';
import { selectAnnouncement } from '@/modules/assistant/presentation/utils/agentAttention';
import {
  markDismissed,
  replaceOutput,
} from '@/modules/assistant/presentation/utils/feedCache';
import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { HomeHeader } from '../HomeHeader';

beforeAll(async () => {
  await i18n.changeLanguage('es');
  useCurrencyStore.setState({ currency: 'COP' });
});

function header(unseen: boolean, onSummariesPress = jest.fn()) {
  render(
    <ThemeProvider>
      <HomeHeader
        name="Sebastián"
        daysLeft={24}
        hidden={false}
        onTogglePrivacy={jest.fn()}
        unseenSummaries={unseen}
        onSummariesPress={onSummariesPress}
      />
    </ThemeProvider>,
  );
  return onSummariesPress;
}

function notice(output: AgentOutput) {
  const handlers = { onOpen: jest.fn(), onDismiss: jest.fn() };
  render(
    <ThemeProvider>
      <SummaryNotice output={output} {...handlers} />
    </ThemeProvider>,
  );
  return handlers;
}

describe('the Resúmenes ring', () => {
  it('lights up while something is unseen, and opens Resúmenes', () => {
    const onPress = header(true);

    expect(screen.getByTestId('summaries-ring-unseen')).toBeTruthy();
    const ring = screen.getByLabelText('Resúmenes, hay uno sin ver');
    fireEvent.press(ring);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('goes grey once everything is seen — still a 44-point door', () => {
    header(false);

    expect(screen.queryByTestId('summaries-ring-unseen')).toBeNull();
    const ring = screen.getByTestId('summaries-ring-seen');
    expect(screen.getByLabelText('Resúmenes')).toBeTruthy();
    const style =
      typeof ring.props.style === 'function'
        ? ring.props.style({ pressed: false })
        : ring.props.style;
    expect(style).toMatchObject({ width: 44, height: 44 });
  });
});

describe('the notice', () => {
  it('announces a Corte by its month, and opens it', () => {
    const { onOpen, onDismiss } = notice(corteV2());

    expect(screen.getByText('El Corte · noviembre')).toBeTruthy();
    expect(screen.getByText('Tu noviembre, contado.')).toBeTruthy();
    fireEvent.press(screen.getByText('Verlo'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('announces a week by its days, and its × dismisses it', () => {
    const { onOpen, onDismiss } = notice(weekV2());

    expect(screen.getByText('Tu semana · 30 nov – 6 dic')).toBeTruthy();
    expect(screen.getByText('Tu semana, contada.')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Quitar este aviso'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('once dismissed it is gone, while the ring keeps counting it until opened', () => {
    const week = weekV2();
    const feed: AgentFeed = { insights: [], outputs: [week], unseenCount: 1 };
    expect(selectAnnouncement(feed.outputs)?.id).toBe(week.id);

    const dismissed = markDismissed(feed, week.id, '2026-12-08T09:00:00Z');
    expect(selectAnnouncement(dismissed.outputs)).toBeNull();
    expect(dismissed.unseenCount).toBe(1);

    const opened = replaceOutput(dismissed, {
      ...dismissed.outputs[0]!,
      readAt: '2026-12-08T10:00:00Z',
    });
    expect(opened.unseenCount).toBe(0);
  });
});
