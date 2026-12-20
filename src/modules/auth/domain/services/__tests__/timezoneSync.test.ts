import { DEFAULT_TIMEZONE, timezoneToSend } from '../timezoneSync';

describe('timezoneToSend', () => {
  it('says nothing when the phone and the server agree', () => {
    expect(timezoneToSend('Europe/Madrid', 'Europe/Madrid')).toBeNull();
    expect(timezoneToSend('America/Bogota', 'America/Bogota')).toBeNull();
  });

  it('sends the zone of the phone when they differ', () => {
    expect(timezoneToSend('Europe/Madrid', 'America/Bogota')).toBe('Europe/Madrid');
    expect(timezoneToSend('America/Mexico_City', 'Europe/Madrid')).toBe(
      'America/Mexico_City',
    );
    expect(timezoneToSend('America/Argentina/Buenos_Aires', 'America/Bogota')).toBe(
      'America/Argentina/Buenos_Aires',
    );
    expect(timezoneToSend('UTC', 'America/Bogota')).toBe('UTC');
  });

  it('takes a server that never said as being at its default', () => {
    expect(DEFAULT_TIMEZONE).toBe('America/Bogota');
    for (const stored of [null, undefined, '']) {
      expect(timezoneToSend('America/Bogota', stored)).toBeNull();
      expect(timezoneToSend('Europe/Madrid', stored)).toBe('Europe/Madrid');
    }
  });

  it('sends nothing when the phone cannot say where it is', () => {
    for (const device of [null, undefined, '', '   ', 'GMT-05:00 Bogotá', 'not a zone']) {
      expect(timezoneToSend(device, 'America/Bogota')).toBeNull();
    }
  });
});
