import {
  closesBackgroundApps,
  gapToTell,
  keepAliveStep,
  LONG_GAP_MS,
  type KeepAliveInput,
} from '../keepAlive';

const HOUR = 60 * 60_000;
const base: KeepAliveInput = {
  granted: true,
  manufacturer: 'Xiaomi',
  gap: null,
  confirmedAt: null,
  dismissedGapAt: 0,
};
const sixHours = { ms: 6 * HOUR, endedAt: 1_000_000 };

describe('closesBackgroundApps', () => {
  it('knows the makers that close apps, however the phone spells them', () => {
    for (const maker of ['Xiaomi', 'Redmi', 'POCO', 'HUAWEI', 'HONOR', 'OPPO'])
      expect(closesBackgroundApps(maker)).toBe(true);
    for (const maker of ['realme', 'OnePlus', 'vivo', ' xiaomi '])
      expect(closesBackgroundApps(maker)).toBe(true);
  });

  it('leaves the rest alone', () => {
    for (const maker of ['samsung', 'Google', 'motorola', ''])
      expect(closesBackgroundApps(maker)).toBe(false);
  });
});

describe('keepAliveStep', () => {
  it('does not exist until the reading is allowed', () => {
    expect(keepAliveStep({ ...base, granted: false })).toBe('hidden');
    expect(keepAliveStep({ ...base, granted: false, gap: sixHours })).toBe('hidden');
  });

  it('is asked on a phone that closes apps', () => {
    expect(keepAliveStep(base)).toBe('todo');
  });

  it('is not asked on a phone that does not', () => {
    expect(keepAliveStep({ ...base, manufacturer: 'samsung' })).toBe('hidden');
  });

  it('is asked on any phone that already had Deshka closed', () => {
    expect(keepAliveStep({ ...base, manufacturer: 'samsung', gap: sixHours })).toBe(
      'todo',
    );
  });

  it('ignores a short gap: that is the system restarting the reader', () => {
    const short = { ms: LONG_GAP_MS - 1, endedAt: 1_000_000 };
    expect(keepAliveStep({ ...base, manufacturer: 'samsung', gap: short })).toBe(
      'hidden',
    );
  });

  it('is done once the person says so', () => {
    expect(keepAliveStep({ ...base, confirmedAt: 500 })).toBe('done');
    expect(keepAliveStep({ ...base, gap: sixHours, confirmedAt: 2_000_000 })).toBe(
      'done',
    );
  });

  it('is asked again when a gap happens after they said so', () => {
    expect(keepAliveStep({ ...base, gap: sixHours, confirmedAt: 500 })).toBe('todo');
  });
});

describe('gapToTell', () => {
  it('says nothing without a long gap', () => {
    expect(gapToTell(base)).toBeNull();
    expect(
      gapToTell({ ...base, gap: { ms: 10 * 60_000, endedAt: 1_000_000 } }),
    ).toBeNull();
  });

  it('tells a long gap, on any phone', () => {
    expect(gapToTell({ ...base, gap: sixHours })).toEqual(sixHours);
    expect(gapToTell({ ...base, manufacturer: 'samsung', gap: sixHours })).toEqual(
      sixHours,
    );
  });

  it('says nothing while the reading is off', () => {
    expect(gapToTell({ ...base, granted: false, gap: sixHours })).toBeNull();
  });

  it('stays closed once dismissed, and comes back only for a new gap', () => {
    const dismissed = { ...base, gap: sixHours, dismissedGapAt: sixHours.endedAt };
    expect(gapToTell(dismissed)).toBeNull();
    const again = { ms: HOUR, endedAt: 2_000_000 };
    expect(gapToTell({ ...dismissed, gap: again })).toEqual(again);
  });

  it('goes away when the person says autostart is on', () => {
    expect(gapToTell({ ...base, gap: sixHours, confirmedAt: 1_500_000 })).toBeNull();
  });
});
