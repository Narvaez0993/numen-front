/**
 * «Tu semana», its six stories from the backend's own example week (30 Nov – 6
 * Dec 2026): what each one must SAY. Rendered still (the list's context), so the
 * copy is whole on screen; the play's «Ahora no» only exists in the player, so
 * that case is drawn in the player's layout.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';
import { usePrivacy } from '@/shared/presentation/theme/usePrivacy';

import { weekV2, wireSlide } from '../../../../infrastructure/__fixtures__/weekV2';
import type { AgentOutput, WeekSlide } from '../../../../domain/types/AgentFeed';
import { Story } from '../Story';
import { type StoryContextValue, StoryProvider } from '../StoryContext';

const NBSP = ' ';

function context(week: AgentOutput, overrides: Partial<StoryContextValue> = {}) {
  return {
    corte: week,
    layout: 'list' as const,
    animate: false,
    haptic: jest.fn(),
    block: jest.fn(),
    release: jest.fn(),
    next: jest.fn(),
    ...overrides,
  };
}

function show(
  week: AgentOutput,
  type: WeekSlide['type'],
  value: StoryContextValue = context(week),
) {
  const slide = week.slides.find((s) => s.type === type);
  if (!slide) throw new Error(`no ${type}`);
  render(
    <ThemeProvider>
      <StoryProvider value={value}>
        <Story slide={slide} playAction={() => <Text>Aplicar</Text>} />
      </StoryProvider>
    </ThemeProvider>,
  );
  return value;
}

beforeAll(async () => {
  await i18n.changeLanguage('es');
  useCurrencyStore.setState({ currency: 'COP' });
});

afterEach(() => usePrivacy.setState({ hidden: false }));

describe('1 · week_cover', () => {
  it('tells the week, its total counted inside the server’s sentence', () => {
    show(weekV2(), 'week_cover');

    expect(screen.getByText('Tu semana,')).toBeTruthy();
    expect(screen.getByText('contada.')).toBeTruthy();
    expect(screen.getByText('$728.000')).toBeTruthy();
    expect(
      screen.getByText(`$728.000 esta semana: 24${NBSP}% por encima de lo normal.`),
    ).toBeTruthy();
    // Six stories, and how long they play — the week's own clocks, summed.
    expect(screen.getByText('6 historias · 48 segundos')).toBeTruthy();
  });

  it('masks the total in privacy mode, not the percent', () => {
    usePrivacy.setState({ hidden: true });
    show(weekV2(), 'week_cover');

    expect(screen.queryByText('$728.000')).toBeNull();
    expect(screen.getByText('$•••.•••')).toBeTruthy();
    expect(screen.getByText(`24${NBSP}%`)).toBeTruthy();
  });
});

describe('2 · week_days', () => {
  it('heads with the heaviest day and names the movement that made it', () => {
    show(weekV2(), 'week_days');

    expect(screen.getByText(`El miércoles se llevó el 39${NBSP}%.`)).toBeTruthy();
    expect(
      screen.getByText('Sin «Éxito Laureles», tu semana fue de $460.000.'),
    ).toBeTruthy();
    // Seven days, Monday first, each with what it cost.
    for (const day of ['L', 'M', 'X', 'J', 'V', 'S', 'D']) {
      expect(screen.getByText(day)).toBeTruthy();
    }
    expect(screen.getByText(`$281${NBSP}mil`)).toBeTruthy();
    expect(screen.getByText('Éxito Laureles')).toBeTruthy();
    expect(screen.getByText('Miércoles · y 2 compras más')).toBeTruthy();
    expect(screen.getByText('$268.000')).toBeTruthy();
  });

  it('a lone movement says only its day', () => {
    const week = weekV2((response) => {
      const days = wireSlide(response, 'week_days');
      (days.top_movement as { more: number }).more = 0;
    });
    show(week, 'week_days');

    expect(screen.getByText('Miércoles')).toBeTruthy();
  });
});

describe('3 · week_categories', () => {
  it('names what weighed, row by row, and the small purchases apart — once', () => {
    show(weekV2(), 'week_categories');

    expect(
      screen.getByText(
        `Lo que más pesó: Mercado, Comida fuera y Domicilios, el 84${NBSP}%.`,
      ),
    ).toBeTruthy();
    expect(screen.getByText('Mercado')).toBeTruthy();
    // Mercado and Domicilios, three each.
    expect(screen.getAllByText('3 compras')).toHaveLength(2);
    expect(screen.getByText('$286.700')).toBeTruthy();
    expect(screen.getByText('Comida fuera')).toBeTruthy();
    expect(screen.getByText('2 compras')).toBeTruthy();
    expect(screen.getByText('Domicilios')).toBeTruthy();
    expect(
      screen.getByText('Además, 8 compras pequeñas que sumaron $44.900.'),
    ).toBeTruthy();
    // The server's second sentence is that card: it is not printed twice.
    expect(screen.queryByText(/Aparte/)).toBeNull();
  });
});

describe('4 · week_caps', () => {
  it('says which cap runs out and when, and which are already done', () => {
    show(weekV2(), 'week_caps');

    expect(
      screen.getByText('A este ritmo, Domicilios se acaba el 19 de diciembre.'),
    ).toBeTruthy();
    expect(screen.getByText('$84.000 de $300.000')).toBeTruthy();
    expect(screen.getByText('Se acaba el 19')).toBeTruthy();
    expect(screen.getByText('$8.600 al día para que alcance')).toBeTruthy();
    // Salidas and Mercado: one big expense made most of the month — not a pace.
    expect(screen.getAllByText('Va bien')).toHaveLength(2);
    expect(screen.getAllByText('Lo grande del mes ya está hecho')).toHaveLength(2);
    expect(
      screen.getByText('La raya blanca: día 6 de 31 · la punteada es a este ritmo'),
    ).toBeTruthy();
  });
});

describe('5 · upcoming', () => {
  it('lists the week’s charges as calendar tiles and counts what is left per day', () => {
    show(weekV2(), 'upcoming');

    expect(screen.getByText('Esta semana se cobran $239.900.')).toBeTruthy();
    // Tuesday the 8th twice (Celular, Netflix), Saturday the 12th.
    expect(screen.getAllByText('MAR')).toHaveLength(2);
    expect(screen.getAllByText('8')).toHaveLength(2);
    expect(screen.getByText('SÁB')).toBeTruthy();
    expect(screen.getByText('Celular')).toBeTruthy();
    expect(screen.getByText('$85.000')).toBeTruthy();
    expect(screen.getByText('Gimnasio')).toBeTruthy();
    expect(
      screen.getByText('Después de esos cobros, hasta el 31 de diciembre'),
    ).toBeTruthy();
    expect(screen.getByText('$68.000')).toBeTruthy();
    expect(screen.getByText('al día')).toBeTruthy();
    expect(screen.getByText('Te quedan $1.986.000 libres en tus cuentas')).toBeTruthy();
    // The server's second sentence is that card.
    expect(screen.queryByText(/Después te quedan/)).toBeNull();
  });
});

describe('6 · week_play', () => {
  it('shows last week’s play done, and this week’s with its button', () => {
    show(weekV2(), 'week_play');

    expect(screen.getByText('Hiciste la jugada pasada. Ahora, otra.')).toBeTruthy();
    expect(screen.getByText('La semana pasada')).toBeTruthy();
    expect(screen.getByText('Pasa $200.000 a «Viaje a Cartagena».')).toBeTruthy();
    expect(screen.getByText('Esta semana')).toBeTruthy();
    expect(
      screen.getByText(
        'Ponle un tope de $110.000 al mes a Café: es lo que más se repite en tus compras pequeñas.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Aplicar')).toBeTruthy();
    expect(screen.getByText('Tu próxima semana llega el lunes 14.')).toBeTruthy();
  });

  it('says when last week’s play is still pending', () => {
    const week = weekV2((response) => {
      const play = wireSlide(response, 'week_play');
      (play.previous as { status: string }).status = 'proposed';
    });
    show(week, 'week_play');

    expect(screen.getByText('La semana pasada · quedó pendiente')).toBeTruthy();
  });

  it('in the player, «Ahora no» moves on and touching the card holds the clock', () => {
    const week = weekV2();
    const value = context(week, { layout: 'story' });
    show(week, 'week_play', value);

    fireEvent(screen.getByText('Esta semana'), 'touchStart');
    expect(value.block).toHaveBeenCalled();
    fireEvent.press(screen.getByText('Ahora no'));
    expect(value.next).toHaveBeenCalledTimes(1);
  });
});
