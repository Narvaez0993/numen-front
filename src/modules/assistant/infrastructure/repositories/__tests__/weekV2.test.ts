/**
 * «Tu semana» travels as contract v2 too — `payload: { version: 2, slides }` —
 * and lands camelCase, one story type at a time, from the backend's own example
 * payload. A week draws the week's six; anything else in it is dropped.
 */
import type { AxiosInstance } from 'axios';

import { weekV2Response, wireSlide } from '../../__fixtures__/weekV2';
import { HttpAssistantRepository } from '../HttpAssistantRepository';

function repository(data: unknown) {
  const http = { get: jest.fn(async () => ({ data })) };
  return new HttpAssistantRepository(http as unknown as AxiosInstance);
}

async function read(data: unknown) {
  return repository(data).getOutput('week-v2-2026-W49');
}

const PLAY_ID = '4c2a8b1e-6d3f-4a9e-b7c5-2e1f0d9c8b7a';

describe('the weekly review v2 mapper', () => {
  it('maps the six stories, in the order the server composed them', async () => {
    const week = await read(weekV2Response());

    expect(week.kind).toBe('weekly_review');
    expect(week.period).toBe('2026-W49');
    expect(week.slides.map((slide) => slide.type)).toEqual([
      'week_cover',
      'week_days',
      'week_categories',
      'week_caps',
      'upcoming',
      'week_play',
    ]);
  });

  it('turns every snake_case field into its camelCase twin', async () => {
    const week = await read(weekV2Response());
    const byType = Object.fromEntries(week.slides.map((s) => [s.type, s]));

    expect(byType.week_cover).toMatchObject({
      total: 728_000,
      normal: 585_194,
      deltaPct: 0.244,
    });
    expect(byType.week_days).toMatchObject({
      byDay: [76_700, 41_000, 280_700, 80_900, 74_000, 126_700, 48_000],
      topDay: 2,
      topPct: 0.3856,
      topMovement: { label: 'Éxito Laureles', amount: 268_000, more: 2 },
      withoutTop: 460_000,
    });
    expect(byType.week_categories).toMatchObject({
      items: [
        {
          categoryId: 'mercado',
          name: 'Mercado',
          icon: 'shopping-cart',
          amount: 286_700,
          count: 3,
          pct: 0.3938,
        },
        { categoryId: 'comida', count: 2 },
        { categoryId: 'domi', icon: 'truck' },
      ],
      smallCount: 8,
      smallTotal: 44_900,
    });
    expect(byType.week_caps).toMatchObject({
      items: [
        {
          name: 'Domicilios',
          scope: 'category',
          target: 300_000,
          spent: 84_000,
          runsOutOn: '2026-12-19',
          perDay: 8_600,
          oneOff: false,
        },
        { name: 'Salidas', scope: 'pocket', runsOutOn: null, perDay: null, oneOff: true },
        { name: 'Mercado', oneOff: true },
      ],
    });
    expect(byType.upcoming).toMatchObject({
      items: [
        { name: 'Celular', amount: 85_000, dueOn: '2026-12-08' },
        { name: 'Netflix', amount: 44_900, dueOn: '2026-12-08' },
        { name: 'Gimnasio', amount: 110_000, dueOn: '2026-12-12' },
      ],
      freeBalance: 1_986_000,
      perDay: 68_000,
      until: '2026-12-31',
    });
    expect(byType.week_play).toMatchObject({
      previous: { text: 'Pasa $200.000 a «Viaje a Cartagena».', status: 'applied' },
      playId: PLAY_ID,
    });
  });

  it('keeps the plays, the week play resolved by id', async () => {
    const week = await read(weekV2Response());

    expect(week.plays.map((play) => [play.id, play.action])).toEqual([
      [PLAY_ID, 'set_category_cap'],
      ['7e5d4c3b-2a19-4f8e-9d7c-6b5a4e3d2c1b', 'contribute_goal'],
    ]);
  });

  it('reads the nullable fields as null', async () => {
    const response = weekV2Response();
    const cover = wireSlide(response, 'week_cover');
    cover.normal = null;
    cover.delta_pct = null;
    const days = wireSlide(response, 'week_days');
    days.without_top = null;
    (wireSlide(response, 'week_categories').items as Record<string, unknown>[])[0]!.icon =
      null;
    const play = wireSlide(response, 'week_play');
    play.previous = null;
    play.play_id = null;

    const week = await read(response);
    const byType = Object.fromEntries(week.slides.map((s) => [s.type, s]));

    expect(byType.week_cover).toMatchObject({ normal: null, deltaPct: null });
    expect(byType.week_days).toMatchObject({ withoutTop: null });
    expect(byType.week_categories).toMatchObject({ items: [{ icon: null }, {}, {}] });
    expect(byType.week_play).toMatchObject({ previous: null, playId: null });
  });

  it('draws only the week’s own stories — a Corte type in a week is dropped', async () => {
    const response = weekV2Response();
    response.payload.slides = [
      ...(response.payload.slides ?? []).slice(0, 1),
      { type: 'month_line' },
      { type: 'something_new' },
    ];

    expect((await read(response)).slides.map((slide) => slide.type)).toEqual([
      'week_cover',
    ]);
  });

  it('a v1 weekly payload has no stories', async () => {
    const response = weekV2Response();
    response.payload = { slides: [] };

    expect((await read(response)).slides).toEqual([]);
  });
});
