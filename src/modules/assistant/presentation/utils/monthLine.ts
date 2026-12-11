/**
 * The cover's line: up to three months of daily spending drawn as ONE stroke,
 * the earlier months in grey and the Corte's month in the accent, without a gap.
 *
 * Pure geometry. The days are smoothed with a centred moving average — raw days
 * are a comb, and the point of the line is the shape of the month — and scaled
 * into a box. Nothing here is a figure the user reads: the totals under the line
 * and the averages come from the payload as they are.
 */

export type LinePoint = { x: number; y: number };

export type MonthLineInput = { daily: number[]; avgPerDay: number };

export type MonthLineGeometry = {
  /** Path of every month before the Corte's, ending where the Corte's starts. */
  before: string | null;
  beforeLength: number;
  /** Path of the Corte's month. */
  now: string;
  nowLength: number;
  /** The closed area under the Corte's month, for a soft fill. */
  nowArea: string;
  /** Vertical hairlines where one month gives way to the next. */
  separators: number[];
  /** Each month's average per day, as a dotted level across its own stretch. */
  averages: { x1: number; x2: number; y: number }[];
  /** Each month's horizontal stretch, for the labels under the line. */
  spans: { x: number; width: number }[];
  end: LinePoint;
};

type Options = {
  /** Days in the moving average. */
  window?: number;
  /**
   * `zero`: the floor is 0 and the ceiling leaves 25 % of air (the cover).
   * `fit`: the line fills the box between its own low and high (the share card).
   */
  scale?: 'zero' | 'fit';
};

export function smooth(values: number[], window: number): number[] {
  const half = Math.floor(window / 2);
  return values.map((_, i) => {
    const lo = Math.max(0, i - half);
    const hi = Math.min(values.length, i + half + 1);
    let sum = 0;
    for (let k = lo; k < hi; k += 1) sum += values[k]!;
    return sum / (hi - lo);
  });
}

export function pathOf(points: LinePoint[]): string {
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
}

export function lengthOf(points: LinePoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y);
  }
  return total;
}

export function monthLineGeometry(
  months: MonthLineInput[],
  width: number,
  height: number,
  options: Options = {},
): MonthLineGeometry {
  const window = options.window ?? 21;
  const days = months.flatMap((m) => m.daily);
  const smoothed = smooth(days, window);
  const n = smoothed.length;

  let floor = 0;
  let ceiling: number;
  if (options.scale === 'fit') {
    const high = Math.max(...smoothed, 0);
    const low = Math.min(...smoothed, high);
    ceiling = high * 1.08;
    floor = low * 0.55;
  } else {
    ceiling = Math.max(...smoothed, ...months.map((m) => m.avgPerDay), 0) * 1.25;
  }
  const range = ceiling - floor;
  const yOf = (v: number) =>
    range > 0 ? height - ((v - floor) / range) * height : height;
  const xOf = (i: number) => (n > 1 ? (i / (n - 1)) * width : 0);

  const points = smoothed.map((v, i) => ({ x: xOf(i), y: yOf(v) }));

  const bounds: [number, number][] = [];
  let start = 0;
  for (const m of months) {
    bounds.push([start, start + m.daily.length]);
    start += m.daily.length;
  }
  const lastStart = bounds.length > 0 ? bounds[bounds.length - 1]![0] : 0;

  const beforePoints = months.length > 1 ? points.slice(0, lastStart + 1) : [];
  const nowPoints = points.slice(lastStart);
  const end = nowPoints[nowPoints.length - 1] ?? { x: 0, y: height };
  const first = nowPoints[0] ?? end;

  return {
    before: beforePoints.length > 1 ? pathOf(beforePoints) : null,
    beforeLength: lengthOf(beforePoints),
    now: pathOf(nowPoints),
    nowLength: lengthOf(nowPoints),
    nowArea:
      nowPoints.length > 1
        ? `${pathOf(nowPoints)} L${end.x.toFixed(1)},${height} L${first.x.toFixed(1)},${height} Z`
        : '',
    separators: bounds.slice(1).map(([a]) => points[a]?.x ?? 0),
    averages: bounds.map(([a, b], k) => ({
      x1: (points[a]?.x ?? 0) + 6,
      x2: (points[b - 1]?.x ?? 0) - 6,
      y: yOf(months[k]!.avgPerDay),
    })),
    spans: bounds.map(([a, b]) => ({
      x: points[a]?.x ?? 0,
      width: Math.max(0, (points[b - 1]?.x ?? 0) - (points[a]?.x ?? 0)),
    })),
    end,
  };
}
