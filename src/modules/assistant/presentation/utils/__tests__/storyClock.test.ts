/**
 * The player's clock: a story runs its time, a hold pauses it where it is, and
 * the story's own hold (the quiz) outlives a finger lifting. Driven with a fake
 * `now` and fake timers, so the race between holding and the timer is exact.
 */
import { createStoryClock } from '../storyClock';

function build() {
  let now = 0;
  const bar: string[] = [];
  const onEnd = jest.fn();
  const clock = createStoryClock({
    now: () => now,
    animate: (from, remaining) => bar.push(`run ${from.toFixed(2)} ${remaining}`),
    freeze: (at) => bar.push(`freeze ${at.toFixed(2)}`),
    onEnd,
  });
  const advance = (ms: number) => {
    now += ms;
    jest.advanceTimersByTime(ms);
  };
  return { clock, bar, onEnd, advance };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('createStoryClock', () => {
  it('runs a story to its end and says so once', () => {
    const { clock, bar, onEnd, advance } = build();
    clock.start(8_000);
    expect(bar).toEqual(['freeze 0.00', 'run 0.00 8000']);
    advance(7_999);
    expect(onEnd).not.toHaveBeenCalled();
    advance(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('a finger holding pauses it where it is, and lifting resumes the rest', () => {
    const { clock, bar, onEnd, advance } = build();
    clock.start(10_000);
    advance(4_000);
    clock.hold('hold');
    advance(20_000);
    expect(onEnd).not.toHaveBeenCalled();
    expect(bar[bar.length - 1]).toBe('freeze 0.40');

    clock.release('hold');
    expect(bar[bar.length - 1]).toBe('run 0.40 6000');
    advance(6_000);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("the story's own hold survives the finger lifting", () => {
    const { clock, onEnd, advance } = build();
    clock.start(10_000);
    clock.hold('story');
    clock.hold('hold');
    clock.release('hold');
    advance(30_000);
    expect(onEnd).not.toHaveBeenCalled();
    expect(clock.isHeld('story')).toBe(true);
  });

  it('the quiz, answered, starts its time from zero', () => {
    const { clock, bar, onEnd, advance } = build();
    clock.start(10_000);
    advance(500);
    clock.hold('story');
    advance(5_000);
    clock.release('story', { restart: true });
    expect(bar[bar.length - 1]).toBe('run 0.00 10000');
    advance(9_999);
    expect(onEnd).not.toHaveBeenCalled();
    advance(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("a new story drops the previous one's hold, but not a finger's", () => {
    const { clock, onEnd, advance } = build();
    clock.start(8_000);
    clock.hold('story');
    clock.start(8_000);
    advance(8_000);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('keeps a hold that landed before the first story started', () => {
    const { clock, onEnd, advance } = build();
    // The quiz's effect runs before the player's: it holds a clock not started.
    clock.hold('story');
    clock.start(10_000, { keepStoryHold: true });
    advance(30_000);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('nothing fires after the player leaves', () => {
    const { clock, onEnd, advance } = build();
    clock.start(8_000);
    advance(2_000);
    clock.stop();
    advance(10_000);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('a hold that is already there is not counted twice', () => {
    const { clock, onEnd, advance } = build();
    clock.start(8_000);
    clock.hold('hold');
    clock.hold('hold');
    clock.release('hold');
    advance(8_000);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
