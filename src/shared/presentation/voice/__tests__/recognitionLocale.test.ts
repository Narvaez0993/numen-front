import { resolveRecognitionLocale } from '../recognitionLocale';

describe('resolveRecognitionLocale', () => {
  it('prefers the device tag that matches the app language', () => {
    expect(resolveRecognitionLocale('es', ['es-MX', 'en-US'])).toBe('es-MX');
    expect(resolveRecognitionLocale('en', ['es-CO', 'en-GB'])).toBe('en-GB');
  });

  it('falls back to the home dialects when the device has no match', () => {
    expect(resolveRecognitionLocale('es', ['en-US'])).toBe('es-CO');
    expect(resolveRecognitionLocale('en', ['fr-FR'])).toBe('en-US');
  });

  it('lets the home currency pick the dialect when the device offers none', () => {
    expect(resolveRecognitionLocale('es', ['en-US'], 'MXN')).toBe('es-MX');
    expect(resolveRecognitionLocale('es', [], 'EUR')).toBe('es-ES');
    expect(resolveRecognitionLocale('es', [], 'USD')).toBe('es-US');
    expect(resolveRecognitionLocale('en', [], 'USD')).toBe('en-US');
    expect(resolveRecognitionLocale('en', ['es-CO'], 'GBP')).toBe('en-GB');
    expect(resolveRecognitionLocale('es', [], 'CLP')).toBe('es-CL');
  });

  it('keeps pesos, and any currency without a dialect, on the home dialects', () => {
    expect(resolveRecognitionLocale('es', ['en-US'], 'COP')).toBe('es-CO');
    expect(resolveRecognitionLocale('en', [], 'COP')).toBe('en-US');
    expect(resolveRecognitionLocale('es', [], 'BRL')).toBe('es-CO');
    expect(resolveRecognitionLocale('en', [], 'MXN')).toBe('en-US');
  });

  it('still prefers what the device speaks over the currency', () => {
    expect(resolveRecognitionLocale('es', ['es-AR'], 'MXN')).toBe('es-AR');
  });

  it('treats regional app languages by their primary subtag', () => {
    expect(resolveRecognitionLocale('en-GB', ['en-AU'])).toBe('en-AU');
    expect(resolveRecognitionLocale('es-419', ['es-AR'])).toBe('es-AR');
  });
});
