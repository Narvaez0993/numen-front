/**
 * El Corte travels as contract v2 — `payload: { version: 2, slides }` — and lands
 * camelCase, one story type at a time. What the client cannot draw (a v1 leftover,
 * a type from a newer server) is dropped rather than shown blank.
 */
import type { AxiosInstance } from 'axios';

import { corteV2Response, wireSlide } from '../../__fixtures__/corteV2';
import { HttpAssistantRepository } from '../HttpAssistantRepository';

function repository(data: unknown) {
  const http = { get: jest.fn(async () => ({ data })) };
  return new HttpAssistantRepository(http as unknown as AxiosInstance);
}

const PLAY_ID = '2b1d7c3e-0a4f-4d2e-9c61-5e8f7a9b0c12';

async function read(data: unknown) {
  return repository(data).getOutput('corte-v2-2026-11');
}

describe('the Corte v2 mapper', () => {
  it('maps the ten stories, in the order the server composed them', async () => {
    const corte = await read(corteV2Response());

    expect(corte.slides.map((slide) => slide.type)).toEqual([
      'month_line',
      'income_vs_spend',
      'categories',
      'small_purchases',
      'weekdays',
      'caps',
      'fixed_charges',
      'mode',
      'next_month',
      'share',
    ]);
  });

  it('turns every snake_case field into its camelCase twin', async () => {
    const corte = await read(corteV2Response());
    const byType = Object.fromEntries(corte.slides.map((s) => [s.type, s]));

    expect(byType.month_line).toMatchObject({
      months: [
        { period: '2026-09', total: 2_504_000, avgPerDay: 83_467 },
        { period: '2026-10', total: 2_396_300 },
        { period: '2026-11', total: 2_702_250 },
      ],
      deltas: [
        { period: '2026-09', pct: 0.0792 },
        { period: '2026-10', pct: 0.1277 },
      ],
    });
    expect(byType.income_vs_spend).toMatchObject({
      income: 3_500_000,
      expense: 2_702_250,
      left: 797_750,
      leftPct: 0.2279,
      previousLeftPct: 0.3153,
    });
    expect(byType.categories).toMatchObject({
      items: [
        {
          categoryId: 'mercado',
          icon: 'shopping-cart',
          avg3m: 736_000,
          deltaPct: 0.0467,
        },
        { categoryId: 'comida', deltaPct: -0.1252 },
        { categoryId: 'subs', icon: 'refresh' },
      ],
    });
    expect(byType.small_purchases).toMatchObject({
      threshold: 10_000,
      count: 37,
      daysEquiv: 2,
      topRepeated: { label: 'Tinto', count: 16, total: 64_000 },
    });
    expect(byType.weekdays).toMatchObject({ topDay: 5, lowDay: 3, ratio: 4.34 });
    expect(byType.caps).toMatchObject({
      items: [
        { name: 'Mercado', scope: 'category', held: true, overBy: 0 },
        { name: 'Domicilios', held: false, overBy: 77_750 },
        { name: 'Salidas', scope: 'pocket', held: true },
      ],
    });
    expect(byType.fixed_charges).toMatchObject({
      monthlyTotal: 412_600,
      yearlyTotal: 4_951_200,
      pctOfSpend: 0.1527,
      items: expect.arrayContaining([{ name: 'Gimnasio', amount: 110_000, isNew: true }]),
    });
    expect(byType.mode).toMatchObject({
      key: 'hormiga',
      traits: [
        { key: 'small_count', value: 37, text: '37 compras pequeñas' },
        { key: 'saved_pct', value: 0.2279, text: 'Guardaste el 23\u00A0%' },
        { key: 'caps_held', value: 2, text: '2 de 3 topes' },
      ],
    });
    expect(byType.next_month).toMatchObject({
      committedTotal: 412_600,
      playId: PLAY_ID,
      items: expect.arrayContaining([
        { name: 'Internet hogar', amount: 129_900, dueOn: '2026-12-03' },
      ]),
    });
    expect(byType.share).toMatchObject({
      modeKey: 'hormiga',
      headlinePct: 0.1277,
      top3: [
        { name: 'Mercado', pct: 0.2851 },
        { name: 'Comida fuera' },
        { name: 'Suscripciones' },
      ],
      smallCount: 37,
      topDay: 5,
    });
  });

  it('keeps the plays as they were, resolved by id from the next-month story', async () => {
    const corte = await read(corteV2Response());

    expect(corte.plays).toEqual([
      expect.objectContaining({
        id: PLAY_ID,
        action: 'raise_category_cap',
        budgetId: 'b-domi',
        categoryId: 'domi',
        currentTarget: 300_000,
        target: 380_000,
        status: 'proposed',
      }),
    ]);
  });

  it('reads the nullable fields as null', async () => {
    const response = corteV2Response();
    wireSlide(response, 'small_purchases').top_repeated = null;
    (wireSlide(response, 'categories').items as Record<string, unknown>[])[0]!.icon =
      null;
    wireSlide(response, 'weekdays').ratio = null;
    wireSlide(response, 'income_vs_spend').previous_left_pct = null;
    const share = wireSlide(response, 'share');
    share.mode_key = null;
    share.headline_pct = null;
    share.top_day = null;

    const corte = await read(response);
    const byType = Object.fromEntries(corte.slides.map((s) => [s.type, s]));

    expect(byType.small_purchases).toMatchObject({ topRepeated: null });
    expect(byType.categories).toMatchObject({ items: [{ icon: null }, {}, {}] });
    expect(byType.weekdays).toMatchObject({ ratio: null });
    expect(byType.income_vs_spend).toMatchObject({ previousLeftPct: null });
    expect(byType.share).toMatchObject({
      modeKey: null,
      headlinePct: null,
      topDay: null,
    });
  });

  it('drops a story type it does not know instead of drawing it blank', async () => {
    const response = corteV2Response();
    response.payload.slides = [
      { type: 'pulse' },
      ...(response.payload.slides ?? []).slice(0, 1),
      { type: 'something_new' },
    ];

    const corte = await read(response);

    expect(corte.slides.map((slide) => slide.type)).toEqual(['month_line']);
  });

  it('a v1 payload (no version) has no stories — v1 is not drawn any more', async () => {
    const response = corteV2Response();
    delete response.payload.version;

    expect((await read(response)).slides).toEqual([]);
  });

  it('a weekly review keeps its own report and carries no Corte stories', async () => {
    const weekly = {
      id: 'w-1',
      kind: 'weekly_review',
      period: '2026-W48',
      payload: {
        diagnosis_text: 'Una semana tranquila.',
        week_total: 500_000,
        prev_week_total: null,
        delta_pct: null,
        top_category_id: null,
        top_category_name: null,
        accountability: [],
      },
      plays: [],
      created_at: '2026-11-30T07:00:00Z',
      read_at: null,
      dismissed_at: null,
    };

    const output = await read(weekly);

    expect(output.slides).toEqual([]);
    expect(output.weekly?.diagnosisText).toBe('Una semana tranquila.');
  });
});
