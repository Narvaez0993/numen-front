import {
  classifyTap,
  createPressController,
  HOLD_DELAY_MS,
  TAP_SLOP,
} from '../pressGesture';

describe('classifyTap', () => {
  it('sends the left third back and the rest forward', () => {
    expect(classifyTap(0.1)).toBe('back');
    expect(classifyTap(0.32)).toBe('back');
    expect(classifyTap(0.34)).toBe('next');
    expect(classifyTap(0.9)).toBe('next');
  });
});

describe('createPressController', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function build() {
    const events: string[] = [];
    const controller = createPressController({
      onHoldStart: () => events.push('hold-start'),
      onHoldEnd: () => events.push('hold-end'),
      onTap: (zone) => events.push(`tap-${zone}`),
    });
    return { events, controller };
  }

  it('a quick touch is a tap in the zone where the finger LANDED', () => {
    const { events, controller } = build();
    controller.pressIn(0.2);
    jest.advanceTimersByTime(HOLD_DELAY_MS - 1);
    controller.pressOut();
    expect(events).toEqual(['tap-back']);
  });

  it('holding past the delay pauses, and the release only resumes', () => {
    const { events, controller } = build();
    controller.pressIn(0.8);
    jest.advanceTimersByTime(HOLD_DELAY_MS);
    controller.pressOut();
    expect(events).toEqual(['hold-start', 'hold-end']);
  });

  it('a second press starts clean after a hold', () => {
    const { events, controller } = build();
    controller.pressIn(0.8);
    jest.advanceTimersByTime(HOLD_DELAY_MS);
    controller.pressOut();
    controller.pressIn(0.9);
    controller.pressOut();
    expect(events).toEqual(['hold-start', 'hold-end', 'tap-next']);
  });
});

describe('createPressController — touches that stop being taps', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function build() {
    const events: string[] = [];
    const controller = createPressController({
      onHoldStart: () => events.push('hold-start'),
      onHoldEnd: () => events.push('hold-end'),
      onTap: (zone) => events.push(`tap-${zone}`),
    });
    return { events, controller };
  }

  it('a finger that travelled was dragging, not tapping', () => {
    const { events, controller } = build();
    controller.pressIn(0.8, { x: 300, y: 400 });
    controller.pressOut({ x: 300, y: 400 + TAP_SLOP + 1 });
    expect(events).toEqual([]);
  });

  it('a little wobble is still a tap', () => {
    const { events, controller } = build();
    controller.pressIn(0.8, { x: 300, y: 400 });
    controller.pressOut({ x: 304, y: 405 });
    expect(events).toEqual(['tap-next']);
  });

  it('once another gesture takes the touch, the release does nothing', () => {
    const { events, controller } = build();
    controller.pressIn(0.8);
    controller.cancel();
    controller.pressOut();
    expect(events).toEqual([]);
  });

  it('a cancelled hold does not resume — whoever cancelled decides', () => {
    const { events, controller } = build();
    controller.pressIn(0.8);
    jest.advanceTimersByTime(HOLD_DELAY_MS);
    controller.cancel();
    controller.pressOut();
    expect(events).toEqual(['hold-start']);
  });

  it('the next press after a cancel is a normal tap again', () => {
    const { events, controller } = build();
    controller.pressIn(0.8);
    controller.cancel();
    controller.pressOut();
    controller.pressIn(0.1);
    controller.pressOut();
    expect(events).toEqual(['tap-back']);
  });

  it('after dispose the hold timer never fires', () => {
    const { events, controller } = build();
    controller.pressIn(0.8);
    controller.dispose();
    jest.advanceTimersByTime(HOLD_DELAY_MS * 2);
    expect(events).toEqual([]);
  });
});
