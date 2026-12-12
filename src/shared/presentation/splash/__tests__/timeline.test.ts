/**
 * The launch animation is a set of pure functions of time. These pin the story it
 * tells: nothing, the astronaut asleep, the coin into the slot, eyes on, smile, name.
 */
import {
  SPLASH_ARRIVED_MS,
  astronautPose,
  awakeOpacity,
  backOut,
  coinPose,
  glowPose,
  happyOpacity,
  namePose,
  softOut,
  spaceOpacity,
  track,
} from '../timeline';

describe('the launch animation timeline', () => {
  it('starts with nothing on screen, so the native splash hands off unseen', () => {
    expect(spaceOpacity(0)).toBe(0);
    expect(astronautPose(0).opacity).toBe(0);
    expect(coinPose(0).opacity).toBe(0);
    expect(awakeOpacity(0)).toBe(0);
    expect(happyOpacity(0)).toBe(0);
    expect(glowPose(0).opacity).toBe(0);
    expect(namePose(0).opacity).toBe(0);
  });

  it('brings the astronaut up asleep before the coin lands', () => {
    const start = astronautPose(0);
    expect(start.translateY).toBeCloseTo(28);
    expect(start.scale).toBeCloseTo(0.92);

    const arrived = astronautPose(400);
    expect(arrived.opacity).toBe(1);
    expect(arrived.translateY).toBeCloseTo(0, 5);
    expect(arrived.scale).toBeCloseTo(1, 5);
    expect(awakeOpacity(600)).toBe(0);
  });

  it('drops the coin from above into the slot, turning on the way', () => {
    expect(coinPose(200).opacity).toBe(0);
    expect(coinPose(260).opacity).toBe(1);

    let last = -Infinity;
    for (let t = 260; t <= 660; t += 20) {
      const y = coinPose(t).translateY;
      expect(y).toBeGreaterThanOrEqual(last);
      last = y;
    }
    expect(coinPose(260).translateY).toBe(-40);
    expect(coinPose(660).translateY).toBe(278);

    expect(coinPose(345).scaleX).toBe(-1);
    expect(coinPose(430).scaleX).toBe(1);
    expect(coinPose(515).scaleX).toBe(-1);
    expect(coinPose(700).opacity).toBe(0);
  });

  it('never squashes the coin to nothing while it turns', () => {
    for (let t = 0; t <= SPLASH_ARRIVED_MS; t += 1) {
      expect(Math.abs(coinPose(t).scaleX)).toBeGreaterThanOrEqual(0.04);
    }
  });

  it('wakes up when the coin is in: a dip, eyes on and a flash', () => {
    expect(astronautPose(700).translateY).toBeCloseTo(7, 1);
    expect(astronautPose(900).translateY).toBeCloseTo(0, 5);
    expect(awakeOpacity(650)).toBe(0);
    expect(awakeOpacity(740)).toBe(1);
    expect(glowPose(730).opacity).toBeCloseTo(0.95);
    expect(glowPose(730).scale).toBeCloseTo(1);
    expect(glowPose(1050).opacity).toBe(0);
  });

  it('ends on the smile and the name, with nothing left over', () => {
    const t = SPLASH_ARRIVED_MS;
    expect(astronautPose(t)).toEqual({ opacity: 1, translateY: 0, scale: 1 });
    expect(awakeOpacity(t)).toBe(1);
    expect(happyOpacity(t)).toBe(1);
    expect(namePose(t)).toEqual({ opacity: 1, translateY: 0 });
    expect(spaceOpacity(t)).toBe(1);
    expect(coinPose(t).opacity).toBe(0);
    expect(glowPose(t).opacity).toBe(0);
  });

  it('holds that picture after the end: it is what reduce-motion shows', () => {
    expect(astronautPose(SPLASH_ARRIVED_MS + 5000)).toEqual(
      astronautPose(SPLASH_ARRIVED_MS),
    );
    expect(namePose(SPLASH_ARRIVED_MS + 5000)).toEqual(namePose(SPLASH_ARRIVED_MS));
  });
});

describe('the curves', () => {
  it('backOut goes past its mark and settles on it', () => {
    expect(backOut(0)).toBeCloseTo(0);
    expect(backOut(1)).toBeCloseTo(1);
    expect(Math.max(...[0.5, 0.6, 0.7, 0.8].map(backOut))).toBeGreaterThan(1);
  });

  it('softOut only decelerates', () => {
    expect(softOut(0)).toBe(0);
    expect(softOut(1)).toBe(1);
    expect(softOut(0.5)).toBeGreaterThan(0.5);
    expect(softOut(2)).toBe(1);
  });

  it('track draws straight lines between its stops and holds outside them', () => {
    const stops = [
      [100, 0],
      [200, 10],
      [400, 30],
    ] as const;
    expect(track(0, stops)).toBe(0);
    expect(track(150, stops)).toBe(5);
    expect(track(300, stops)).toBe(20);
    expect(track(999, stops)).toBe(30);
    expect(track(5, [])).toBe(0);
  });
});
