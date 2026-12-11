/**
 * The ten Corte stories, each from the realistic November fixture: what each one
 * must SAY. Rendered still (the list's context), so the copy is whole on screen —
 * the motion has its own tests, the words are what these pin.
 *
 * The quiz is the exception: it is drawn in the player's layout, because the game
 * only exists there.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';
import { usePrivacy } from '@/shared/presentation/theme/usePrivacy';

import {
  corteV2,
  firstMonthCorte,
  wireSlide,
} from '../../../../infrastructure/__fixtures__/corteV2';
import type { AgentOutput, Slide } from '../../../../domain/types/AgentFeed';
import { CorteStory } from '../corte/CorteStory';
import { type StoryContextValue, StoryProvider } from '../StoryContext';

const NBSP = '\u00A0';

function context(corte: AgentOutput, overrides: Partial<StoryContextValue> = {}) {
  return {
    corte,
    layout: 'list' as const,
    animate: false,
    haptic: jest.fn(),
    block: jest.fn(),
    release: jest.fn(),
    next: jest.fn(),
    ...overrides,
  };
}

function slideOf<T extends Slide['type']>(corte: AgentOutput, type: T) {
  const slide = corte.slides.find((s) => s.type === type);
  if (!slide) throw new Error(`no ${type}`);
  return slide as Extract<Slide, { type: T }>;
}

function show(
  corte: AgentOutput,
  type: Slide['type'],
  value: StoryContextValue = context(corte),
  extra: { playAction?: () => ReactNode; onShare?: jest.Mock } = {},
) {
  render(
    <ThemeProvider>
      <StoryProvider value={value}>
        <CorteStory slide={slideOf(corte, type)} {...extra} />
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

describe('1 · month_line', () => {
  it('names the months on the line and tells the month, after the line', () => {
    show(corteV2(), 'month_line');

    expect(screen.getByText('El Corte · noviembre 2026')).toBeTruthy();
    expect(screen.getByText('Septiembre')).toBeTruthy();
    expect(screen.getByText('Octubre')).toBeTruthy();
    expect(screen.getByText('Noviembre')).toBeTruthy();
    expect(screen.getByText(`$2,7${NBSP}M`)).toBeTruthy();
    expect(screen.getByText('Noviembre,')).toBeTruthy();
    expect(screen.getByText('contado.')).toBeTruthy();
    expect(
      screen.getByText(/Noviembre pesó más: 13.% por encima de octubre\./),
    ).toBeTruthy();
    expect(screen.getByText(/el promedio de cada mes/)).toBeTruthy();
  });

  it('a first month is one month on the line, said once', () => {
    show(firstMonthCorte(), 'month_line');

    expect(screen.queryByText('Septiembre')).toBeNull();
    expect(screen.getByText(/es tu promedio/)).toBeTruthy();
    expect(screen.getAllByText(/Es tu primer mes/)).toHaveLength(1);
  });
});

describe('2 · income_vs_spend', () => {
  it('counts what was left and sets the two months side by side', () => {
    show(corteV2(), 'income_vs_spend');

    expect(screen.getByText('Te quedaron')).toBeTruthy();
    expect(screen.getByText('$797.750')).toBeTruthy();
    // The sentence's lead-in IS the big number above it: it is not said twice.
    expect(
      screen.getByText(
        `Guardaste el 23${NBSP}% de lo que entró. En octubre te había quedado el 32${NBSP}%.`,
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/Te quedaron \$797/)).toBeNull();
    expect(screen.getByText('Salió $2.702.250')).toBeTruthy();
    expect(screen.getByText('Entró $3.500.000')).toBeTruthy();
    expect(screen.getByText('Lo que te quedó')).toBeTruthy();
    expect(screen.getByText('octubre')).toBeTruthy();
    // In the lead, on the bar's striped end and on the comparison.
    expect(screen.getAllByText(`23${NBSP}%`)).toHaveLength(3);
    expect(screen.getAllByText(`32${NBSP}%`)).toHaveLength(2);
  });

  it('masks the amounts in privacy mode, not the percents', () => {
    usePrivacy.setState({ hidden: true });
    show(corteV2(), 'income_vs_spend');

    expect(screen.queryByText('$797.750')).toBeNull();
    expect(screen.getByText('$•••.•••')).toBeTruthy();
    expect(screen.getAllByText(`23${NBSP}%`)).toHaveLength(3);
  });

  it('a month that spent more than it earned says so, without a «te quedó»', () => {
    const corte = corteV2((response) => {
      const income = wireSlide(response, 'income_vs_spend');
      income.expense = 3_700_000;
      income.left = -200_000;
      income.left_pct = -0.0571;
      income.previous_left_pct = null;
      income.text = 'Este mes salió más de lo que entró.';
    });
    show(corte, 'income_vs_spend');

    expect(screen.getByText('Gastaste de más')).toBeTruthy();
    expect(screen.getByText('$200.000')).toBeTruthy();
    expect(screen.queryByText('Te quedó')).toBeNull();
    expect(screen.queryByText('Lo que te quedó')).toBeNull();
  });
});

describe('3 · categories', () => {
  it('heads with the sentence and measures each against its average', () => {
    show(corteV2(), 'categories');

    expect(
      screen.getByText(
        `Lo que más se movió: Suscripciones, 36${NBSP}% por encima de lo normal.`,
      ),
    ).toBeTruthy();
    expect(screen.getByText('$770.400')).toBeTruthy();
    expect(screen.getByText(`5${NBSP}% más que tu promedio`)).toBeTruthy();
    expect(screen.getByText(`13${NBSP}% menos que tu promedio`)).toBeTruthy();
    expect(screen.getByText(`36${NBSP}% más que tu promedio`)).toBeTruthy();
    expect(
      screen.getByText('La marca es tu promedio de los últimos tres meses'),
    ).toBeTruthy();
  });

  it('a category without an icon still gets a well', () => {
    show(
      corteV2((response) => {
        (wireSlide(response, 'categories').items as Record<string, unknown>[])[0]!.icon =
          null;
      }),
      'categories',
    );
    expect(screen.getByText('Mercado')).toBeTruthy();
  });
});

describe('4 · small_purchases', () => {
  it('counts the purchases and their total inside the headline, and says the rest once', () => {
    show(corteV2(), 'small_purchases');

    expect(screen.getByText('37 compras pequeñas sumaron $208.500.')).toBeTruthy();
    expect(
      screen.getByText(
        'Juntas son 2 días de tu mes. La que más repetiste: «Tinto», 16 veces.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Café · 25')).toBeTruthy();
    expect(screen.getByText('La que más repetiste')).toBeTruthy();
    expect(screen.getByText('«Tinto», 16 veces')).toBeTruthy();
  });

  it('shows «La que más repetiste» only when there is one', () => {
    show(
      corteV2((response) => {
        wireSlide(response, 'small_purchases').top_repeated = null;
      }),
      'small_purchases',
    );

    expect(screen.queryByText('La que más repetiste')).toBeNull();
  });
});

describe('5 · weekdays, still (the list)', () => {
  it('shows the week directly, with no game to play', () => {
    const value = show(corteV2(), 'weekdays');

    expect(screen.queryByText('¿Qué día de la semana crees que gastas más?')).toBeNull();
    expect(
      screen.getByText('Los sábados pesan: uno cuesta lo que 4 jueves.'),
    ).toBeTruthy();
    expect(
      screen.getByText('Lo que gastas, en promedio, cada día de la semana.'),
    ).toBeTruthy();
    expect(screen.getByText('$228.681')).toBeTruthy();
    expect(screen.getByText('$52.750')).toBeTruthy();
    expect(value.block).not.toHaveBeenCalled();
  });
});

describe('5 · weekdays, the quiz', () => {
  function play() {
    const corte = corteV2();
    return show(corte, 'weekdays', context(corte, { layout: 'story' }));
  }

  it('asks first and holds the clock until the answer', () => {
    const value = play();

    expect(screen.getByText('¿Qué día de la semana crees que gastas más?')).toBeTruthy();
    expect(screen.getByText('Toca uno. Después te cuento.')).toBeTruthy();
    expect(screen.queryByText('$228.681')).toBeNull();
    expect(value.block).toHaveBeenCalledTimes(1);
  });

  it('right on the day: «¡Le atinaste!», and the clock starts over', () => {
    const value = play();

    fireEvent.press(screen.getByLabelText('Creo que el sábado'));

    expect(
      screen.getByText('¡Le atinaste! Es tu día más caro: $228.681 en promedio.'),
    ).toBeTruthy();
    // In the verdict and over the Saturday bar.
    expect(screen.getAllByText('$228.681')).toHaveLength(2);
    expect(value.release).toHaveBeenCalledWith(true);
    expect(value.haptic).toHaveBeenCalledWith('success');
  });

  it('the runner-up: «Casi»', () => {
    play();
    fireEvent.press(screen.getByLabelText('Creo que el martes'));
    expect(
      screen.getByText('Dijiste martes. Casi: es tu segundo día más caro.'),
    ).toBeTruthy();
  });

  it('anything else: «Ni cerca», naming the real day', () => {
    play();
    fireEvent.press(screen.getByLabelText('Creo que el lunes'));
    expect(
      screen.getByText('Dijiste lunes. Ni cerca: tu día es el sábado.'),
    ).toBeTruthy();
  });

  it('«Saltar» shows the week without a verdict', () => {
    const value = play();
    fireEvent.press(screen.getByText('Saltar'));
    expect(
      screen.getByText('Lo que gastas, en promedio, cada día de la semana.'),
    ).toBeTruthy();
    expect(value.release).toHaveBeenCalledWith(true);
  });
});

describe('6 · caps', () => {
  it('scores the caps and says which broke, by how much', () => {
    show(corteV2(), 'caps');

    expect(screen.getByText('Aguantaron 2 de 3.')).toBeTruthy();
    expect(screen.getByText('Domicilios se pasó $77.750.')).toBeTruthy();
    expect(screen.getAllByText('Aguantó')).toHaveLength(2);
    expect(screen.getByText('Se pasó $77.750')).toBeTruthy();
    expect(screen.getByText(`Tope $1.200.000 · usaste el 64${NBSP}%`)).toBeTruthy();
  });

  it('only the cap that broke says it went over — the held ones carry over_by 0', () => {
    show(corteV2(), 'caps');
    expect(screen.getAllByText(/^Se pasó/)).toHaveLength(1);
  });
});

describe('7 · fixed_charges', () => {
  it('says the year, lists the charges and tags the new one', () => {
    show(corteV2(), 'fixed_charges');

    expect(screen.getByText('Al año')).toBeTruthy();
    expect(screen.getByText('$4.951.200')).toBeTruthy();
    expect(screen.getByText(/se fueron en cobros fijos/)).toBeTruthy();
    expect(screen.getByText('Internet hogar')).toBeTruthy();
    expect(screen.getAllByText('Nuevo')).toHaveLength(1);
  });
});

describe('8 · mode', () => {
  it('names the mode from its key and shows the traits as they came', () => {
    show(corteV2(), 'mode');

    expect(
      screen.getByText('Después de todo lo que viste, tu modo de noviembre es…'),
    ).toBeTruthy();
    expect(screen.getByText('Modo hormiga')).toBeTruthy();
    expect(
      screen.getByText('Tu mes tuvo hormigas: muchas compras chiquitas.'),
    ).toBeTruthy();
    expect(screen.getByText('37 compras pequeñas')).toBeTruthy();
    expect(screen.getByText(`Guardaste el 23${NBSP}%`)).toBeTruthy();
    expect(screen.getByText('2 de 3 topes')).toBeTruthy();
  });

  it.each([
    ['mano_firme', 'Mano firme'],
    ['fin_de_semana', 'Fin de semana'],
    ['piloto_automatico', 'Piloto automático'],
    ['antojos', 'Mes de antojos'],
    ['ahorro', 'Modo ahorro'],
  ])('«%s» is titled «%s»', (key, title) => {
    show(
      corteV2((response) => {
        wireSlide(response, 'mode').key = key;
      }),
      'mode',
    );
    expect(screen.getByText(title)).toBeTruthy();
  });
});

describe('9 · next_month', () => {
  it('counts what December owes and offers the play with the real button', () => {
    const playAction = jest.fn(() => <Text>Aplicar</Text>);
    show(corteV2(), 'next_month', undefined, { playAction });

    // The server's sentence is the headline itself: said once, counting.
    expect(
      screen.getAllByText('Diciembre ya tiene $412.600 comprometidos.'),
    ).toHaveLength(1);
    expect(screen.getByText('Internet hogar')).toBeTruthy();
    expect(screen.getByText('vence el 3')).toBeTruthy();
    expect(screen.getByText('y 4 más')).toBeTruthy();
    expect(
      screen.getByText('Domicilios pide más: pasa su tope de $300.000 a $380.000.'),
    ).toBeTruthy();
    expect(screen.getByText('Aplicar')).toBeTruthy();
    expect(playAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'raise_category_cap' }),
    );
  });

  it('«Ahora no» moves on to the next story', () => {
    const corte = corteV2();
    const value = show(corte, 'next_month', context(corte, { layout: 'story' }));
    fireEvent.press(screen.getByText('Ahora no'));
    expect(value.next).toHaveBeenCalledTimes(1);
  });

  it('an applied play reads as done', () => {
    show(
      corteV2((response) => {
        (response.plays[0] as { status: string }).status = 'applied';
      }),
      'next_month',
    );
    expect(screen.getByText('Jugada aplicada')).toBeTruthy();
  });
});

describe('10 · share', () => {
  it('starts on «La línea»: the change against last month and two facts', () => {
    show(corteV2(), 'share');

    expect(screen.getByText(`+13${NBSP}%`)).toBeTruthy();
    expect(screen.getByText('que octubre')).toBeTruthy();
    expect(screen.getByText('Modo hormiga')).toBeTruthy();
    expect(screen.getByText('Sábado')).toBeTruthy();
    expect(screen.getByText('37')).toBeTruthy();
  });

  it('tapping the card or a dot switches design', () => {
    show(corteV2(), 'share');

    fireEvent.press(screen.getByLabelText('Cambiar de diseño'));
    expect(screen.getByText('Top 3')).toBeTruthy();
    expect(screen.getByText('Comida fuera')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Diseño: El póster'));
    expect(
      screen.getByText(/37 compras pequeñas, y 13.% más que octubre\./),
    ).toBeTruthy();
  });

  it('without a mode story, no mode is printed — the month is the title', () => {
    show(
      corteV2((response) => {
        wireSlide(response, 'share').mode_key = null;
      }),
      'share',
    );
    expect(screen.queryByText('Modo hormiga')).toBeNull();

    fireEvent.press(screen.getByLabelText('Diseño: El póster'));
    expect(screen.getByText('Noviembre')).toBeTruthy();
    expect(screen.queryByText(/Modo/)).toBeNull();
  });

  it('a first month shares without a change to compare', () => {
    show(firstMonthCorte(), 'share');
    expect(screen.queryByText('que octubre')).toBeNull();
    expect(screen.getAllByText('Modo hormiga').length).toBeGreaterThan(0);
  });

  it('carries no money, so privacy mode has nothing to hide', () => {
    usePrivacy.setState({ hidden: true });
    show(corteV2(), 'share');
    expect(screen.getByText('37')).toBeTruthy();
  });

  it('«Compartir» and «Guardar» hand the chosen card to the screen', () => {
    const onShare = jest.fn();
    show(corteV2(), 'share', undefined, { onShare });

    fireEvent.press(screen.getByText('Compartir'));
    fireEvent.press(screen.getByLabelText('Diseño: El top 3'));
    fireEvent.press(screen.getByText('Guardar'));

    expect(onShare.mock.calls).toEqual([
      ['line', 'share'],
      ['top', 'save'],
    ]);
  });
});
