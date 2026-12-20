import { parseAmount, parseNotice } from '../parseNotice';
import type { RawNotice } from '../types/BankNotice';

// 15 Dec 2026, 13:15 local time.
const POSTED = new Date(2026, 11, 15, 13, 15).getTime();

const sms = (text: string, title = '891333'): RawNotice => ({
  key: `k:${text}`,
  packageName: 'com.google.android.apps.messaging',
  title,
  text,
  postedAt: POSTED,
});

const push = (packageName: string, title: string, text: string): RawNotice => ({
  key: `k:${text}`,
  packageName,
  title,
  text,
  postedAt: POSTED,
});

describe('parseAmount', () => {
  it.each([
    ['38.900', 38900],
    ['38,900', 38900],
    ['38.900,00', 38900],
    ['38,900.00', 38900],
    ['1.250.000', 1250000],
    ['1,250,000.00', 1250000],
    ['38900', 38900],
    ['12500,00', 12500],
    ['5.000.', 5000],
    ['900', 900],
  ])('reads %s as %d pesos', (raw, pesos) => {
    expect(parseAmount(raw)).toBe(pesos);
  });

  it.each(['38.90.0', '1.2500.000', '0', '', '3,8900.0', '12.3456'])(
    'refuses %s instead of guessing',
    (raw) => {
      expect(parseAmount(raw)).toBeNull();
    },
  );
});

describe('parseAmount · the home currency decides the unit', () => {
  // Pesos have no cents: with or without the currency named, nothing changes.
  it.each([
    ['38.500', 38500],
    ['1.250.000,00', 1250000],
    ['38.900,00', 38900],
    ['38,900.00', 38900],
    ['12500,00', 12500],
    ['38900', 38900],
    ['5.000.', 5000],
  ])('still reads %s as %d pesos', (raw, pesos) => {
    expect(parseAmount(raw)).toBe(pesos);
    expect(parseAmount(raw, 'COP')).toBe(pesos);
  });

  it.each(['38.90.0', '1.2500.000', '0', '', '3,8900.0', '12.3456', '0,50'])(
    'still refuses %s in pesos',
    (raw) => {
      expect(parseAmount(raw, 'COP')).toBeNull();
    },
  );

  it.each([
    ['38.50', 3850],
    ['38,50', 3850],
    ['1,234.50', 123450],
    ['1.234,50', 123450],
    ['38', 3800],
    ['38.5', 3850],
    ['0.99', 99],
    ['1,234', 123400],
    ['1.250.000', 125000000],
    ['12500,00', 1250000],
    ['38.50.', 3850],
  ])('reads %s as %d cents', (raw, cents) => {
    expect(parseAmount(raw, 'USD')).toBe(cents);
    expect(parseAmount(raw, 'EUR')).toBe(cents);
    expect(parseAmount(raw, 'MXN')).toBe(cents);
  });

  it.each(['38.90.0', '1.2500.000', '0', '0.00', '', '3,8900.0', '12.3456'])(
    'refuses %s in a currency with cents too',
    (raw) => {
      expect(parseAmount(raw, 'USD')).toBeNull();
    },
  );
});

describe('parseNotice · the home currency', () => {
  const nequi = (text: string) => push('com.nequi.MobileApp', 'Nequi', text);

  it('reads pesos the same with no currency and with COP', () => {
    const notice = nequi('Pagaste $38.500 en JUAN VALDEZ');
    expect(parseNotice(notice)).toMatchObject({ amount: 38500 });
    expect(parseNotice(notice, 'COP')).toEqual(parseNotice(notice));
    const cents = sms(
      'Bancolombia: Compraste $1.250.000,00 en ALKOSTO con tu T.Deb *1234, el 15/12/2026 a las 13:12.',
    );
    expect(parseNotice(cents)).toMatchObject({ amount: 1250000 });
    expect(parseNotice(cents, 'COP')).toEqual(parseNotice(cents));
  });

  it('keeps the cents when the home currency has them', () => {
    expect(parseNotice(nequi('Pagaste $38.50 en JUAN VALDEZ'), 'USD')).toMatchObject({
      amount: 3850,
      counterpart: 'Juan Valdez',
    });
    expect(parseNotice(nequi('Pagaste $1,234.50 en JUAN VALDEZ'), 'MXN')).toMatchObject({
      amount: 123450,
    });
    expect(parseNotice(nequi('Pagaste $38 en JUAN VALDEZ'), 'USD')).toMatchObject({
      amount: 3800,
    });
  });
});

describe('parseNotice · purchases', () => {
  it('reads a Bancolombia card purchase', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Compraste $38.900,00 en RAPPI COLOMBIA con tu T.Deb *1234, el 15/12/2026 a las 13:12. Si tienes dudas, encuentranos aqui: 6045109095 o 018000931987. Estamos cerca.',
        ),
      ),
    ).toEqual({
      bank: 'bancolombia',
      sender: null,
      confidence: 'known',
      kind: 'purchase',
      amount: 38900,
      counterpart: 'Rappi Colombia',
      productHint: '1234',
      cardHint: null,
      occurredOn: '2026-12-15',
    });
  });

  it('reads the older «le informa Compra por» wording', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia le informa Compra por $84.300,00 en EXITO LAURELES 19:40. 14/12/2026 T.Deb *1234. Inquietudes al 6045109095/018000931987.',
        ),
      ),
    ).toMatchObject({
      kind: 'purchase',
      amount: 84300,
      counterpart: 'Exito Laureles',
      occurredOn: '2026-12-14',
    });
  });

  it('keeps the shop and drops the payment processor', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Compraste $26.900,00 en PAYU*NETFLIX con tu T.Cred *9876, el 15/12/2026 a las 08:00.',
        ),
      ),
    ).toMatchObject({ counterpart: 'Netflix', productHint: '9876', amount: 26900 });
  });

  it('reads a Nequi payment from its app', () => {
    expect(
      parseNotice(push('com.nequi.MobileApp', 'Nequi', 'Pagaste $12.500 en JUAN VALDEZ')),
    ).toEqual({
      bank: 'nequi',
      sender: null,
      confidence: 'generic',
      kind: 'payment',
      amount: 12500,
      counterpart: 'Juan Valdez',
      productHint: null,
      cardHint: null,
      occurredOn: '2026-12-15',
    });
  });

  it('reads «tu pago por … fue exitoso»', () => {
    expect(
      parseNotice(
        push('com.nequi.MobileApp', '¡Listo!', 'Tu pago por $46.800 en D1 fue exitoso.'),
      ),
    ).toMatchObject({ kind: 'payment', amount: 46800, counterpart: 'D1' });
  });

  it('reads a bill paid from an account', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Pagaste $185.400,00 a EPM desde tu producto *1234 el 15/12/2026 a las 09:30.',
        ),
      ),
    ).toMatchObject({
      kind: 'payment',
      amount: 185400,
      counterpart: 'Epm',
      productHint: '1234',
    });
  });

  it('reads a Davivienda purchase with a two-digit year', () => {
    expect(
      parseNotice(
        sms(
          'Davivienda: Compra por $32.900 en EL CORRAL con tu tarjeta *4321. 14/12/26 20:15',
          '85327',
        ),
      ),
    ).toMatchObject({
      bank: 'davivienda',
      amount: 32900,
      counterpart: 'El Corral',
      occurredOn: '2026-12-14',
    });
  });
});

describe('parseNotice · money that is not spending', () => {
  it('reads a transfer out as a transfer, never a purchase', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Transferiste $200.000,00 desde tu cuenta *1234 a la cuenta *5678 el 14/12/2026 a las 10:05.',
        ),
      ),
    ).toMatchObject({ kind: 'transfer_out', amount: 200000, occurredOn: '2026-12-14' });
  });

  it('reads who the money was sent to', () => {
    expect(
      parseNotice(push('com.nequi.MobileApp', 'Nequi', 'Enviaste $50.000 a Maria Lopez')),
    ).toMatchObject({ kind: 'transfer_out', amount: 50000, counterpart: 'Maria Lopez' });
  });

  it('reads a withdrawal', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Retiraste $100.000,00 en cajero CENTRO con tu T.Deb *1234, el 15/12/2026 a las 11:00.',
        ),
      ),
    ).toMatchObject({ kind: 'withdrawal', amount: 100000 });
  });

  it('reads money received as income, even when it says «transferencia»', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Recibiste una transferencia por $500.000,00 de JUAN PEREZ en tu cuenta *1234, el 15/12/2026 a las 10:00.',
        ),
      ),
    ).toMatchObject({ kind: 'income', amount: 500000 });
  });
});

describe('parseNotice · what it refuses to read', () => {
  it.each([
    [
      'a declined purchase',
      'Bancolombia: Tu compra por $38.900,00 en RAPPI fue rechazada. Revisa tu saldo.',
    ],
    [
      'a purchase that did not go through',
      'Bancolombia: La compra por $38.900 en RAPPI no fue exitosa.',
    ],
    [
      'a reversal',
      'Bancolombia: Reversamos la compra por $38.900,00 en RAPPI. El dinero vuelve a tu cuenta.',
    ],
    [
      'a one-time code',
      'Bancolombia: Tu clave dinamica para la compra por $38.900 es 123456. No la compartas.',
    ],
    [
      'an offer',
      'Bancolombia: Tienes un credito preaprobado por $5.000.000. Aprovecha hoy.',
    ],
    [
      'a notice with a balance next to the purchase',
      'Bancolombia: Compraste $38.900 en RAPPI. Tu saldo es $1.200.000.',
    ],
    [
      'a payment reminder',
      'Bancolombia: Recordatorio, tu proximo pago por $320.000 vence el 20/12/2026.',
    ],
    [
      'a request for money',
      'Nequi: Juan te esta cobrando $20.000. Entra a la app para pagar.',
    ],
    [
      'an amount that cannot be read',
      'Bancolombia: Compraste $38.90.0 en RAPPI con tu T.Deb *1234.',
    ],
    ['a purchase with no amount', 'Bancolombia: Compraste en RAPPI con tu T.Deb *1234.'],
  ])('%s', (_what, text) => {
    expect(parseNotice(sms(text))).toBeNull();
  });

  it('a message that is not from a bank', () => {
    expect(
      parseNotice(sms('Mami: te pague $38.900 en Rappi, me los debes', 'Mami')),
    ).toBeNull();
  });

  it('a bank app notice with no verb it knows', () => {
    expect(
      parseNotice(
        push('com.nequi.MobileApp', 'Nequi', 'Tu colchon tiene $300.000 guardados'),
      ),
    ).toBeNull();
  });
});

describe('parseNotice · dates', () => {
  it('uses the day the notice arrived when the notice has no date', () => {
    expect(
      parseNotice(push('com.nequi.MobileApp', 'Nequi', 'Pagaste $9.000 en TIENDA')),
    ).toMatchObject({ occurredOn: '2026-12-15' });
  });

  it('ignores a date that cannot be this payment’s', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Compraste $9.000 en TIENDA con tu T.Deb *1234, el 15/12/2031 a las 13:12.',
        ),
      ),
    ).toMatchObject({ occurredOn: '2026-12-15' });
    expect(
      parseNotice(
        sms(
          'Bancolombia: Compraste $9.000 en TIENDA con tu T.Deb *1234, el 31/02/2026 a las 13:12.',
        ),
      ),
    ).toMatchObject({ occurredOn: '2026-12-15' });
  });
});

/**
 * Messages as Bancolombia really sends them (December 2026), with names and
 * numbers changed. Each one was read wrong, or not at all, before it was here.
 */
describe('parseNotice · Bancolombia as it really writes', () => {
  it('reads a card purchase and drops the processor before the shop', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Compraste $15.400,00 en DLO*Didi con tu T.Deb *8959, el 15/12/2026 a las 20:15. Si tienes dudas, encuentranos aqui: 6045109095 o 018000931987. Estamos cerca.',
        ),
      ),
    ).toMatchObject({
      kind: 'purchase',
      amount: 15400,
      counterpart: 'Didi',
      productHint: '8959',
    });
  });

  it('keeps the shop when the processor comes after it', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Compraste $27.550,00 en DIDI RIDES*DL con tu T.Deb *8959, el 15/12/2026 a las 17:51.',
        ),
      ),
    ).toMatchObject({ amount: 27550, counterpart: 'Didi Rides' });
  });

  it('drops the reference stuck to a shop’s name', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Compraste $18.500,00 en Spotify P4A22E0D70 con tu T.Deb *8959, el 14/12/2026 a las 18:44.',
        ),
      ),
    ).toMatchObject({ amount: 18500, counterpart: 'Spotify' });
  });

  it('keeps a shop written as a web address', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Compraste $30.900,00 en help.hbomax.com con tu T.Deb *8959, el 14/12/2026 a las 01:16.',
        ),
      ),
    ).toMatchObject({ amount: 30900, counterpart: 'help.hbomax.com' });
  });

  it('reads a bill paid from an account whose digits have no asterisk', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Pagaste $472,210.00 a PAGOS ELECTRONICOS DAVIBANK desde tu producto 6609 el 13/12/2026 22:11:22. ¿Dudas? Llamanos al 6045109095. Estamos cerca',
        ),
      ),
    ).toMatchObject({
      kind: 'payment',
      amount: 472210,
      counterpart: 'Pagos Electronicos Davibank',
      productHint: '6609',
      occurredOn: '2026-12-13',
    });
  });

  it('reads a QR payment: «codigo QR» is not a security code', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: ANA PEREZ GOMEZ pagaste  26,000.00 por codigo QR desde tu cuenta *6609 a la llave 0090000000 el 15/12/2026 a las 12:33. Con codigo QR es facil y de una. Dudas al 018000912345.',
        ),
      ),
    ).toMatchObject({
      kind: 'payment',
      amount: 26000,
      counterpart: null,
      productHint: '6609',
    });
  });

  it('reads a payment button as a payment, with the shop', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Transferiste $160,000.00 por Boton Bancolombia a UNE EPM Telecomunicaciones SA desde producto *6609. 15/12/2026 22:15:02 ¿Dudas? 018000931987.',
        ),
      ),
    ).toMatchObject({
      kind: 'payment',
      amount: 160000,
      counterpart: 'UNE EPM Telecomunicaciones SA',
      productHint: '6609',
    });
  });

  it('reads a transfer to an account number, with the account it left from', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Transferiste $25,000.00 desde tu cuenta *6609 a la cuenta *3000000000 el 15/12/26 a las 08:43. ¿Dudas? Llamanos al 018000931987. Estamos cerca.',
        ),
      ),
    ).toMatchObject({
      kind: 'transfer_out',
      amount: 25000,
      counterpart: null,
      productHint: '6609',
    });
  });

  it('finds the person a transfer by key went to', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: ANA, transferiste $50,000.00 a la llave 1000000000 desde tu cuenta *6609 a Juan Andres Perez Gomez el 15/12/26 a las 21:58. Con Bre-b es de una y gratis. Dudas al 018000912345.',
        ),
      ),
    ).toMatchObject({
      kind: 'transfer_out',
      amount: 50000,
      counterpart: 'Juan Andres Perez Gomez',
    });
  });

  it('reads paying off a credit card as money between own products', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Pagaste $103,224 en la tarjeta de credito *4147 desde la cuenta *6609, el 15/12/2026 19:07. ¿Dudas? Llamanos al 018000912345. Estamos cerca.',
        ),
      ),
    ).toMatchObject({
      kind: 'card_payment',
      amount: 103224,
      counterpart: null,
      productHint: '6609',
      cardHint: '4147',
    });
  });

  it('reads a withdrawal in millions, without a name', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Retiraste $3,000,000 en nuestro corresponsal REDY PARQUE BOLIVAR en MEDELLIN, el 15/12/26 a las 13:04. Si tienes dudas, hablemos: 018000931987. A tu lado siempre.',
        ),
      ),
    ).toMatchObject({ kind: 'withdrawal', amount: 3000000, counterpart: null });
  });

  it('reads money received as income', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Recibiste una transferencia por $1,263,000 de JUAN PEREZ en tu cuenta **6609, el 15/12/2026 a las 13:50. Si tienes dudas, hablemos: 018000931987. Siempre a tu lado.',
        ),
      ),
    ).toMatchObject({ kind: 'income', amount: 1263000 });
  });

  it.each([
    'Bancolombia: $12.801.078 suman tus gastos en 3 meses,Ana. Cuidalos por un buen puntaje. Entra a app Mi Bancolombia, Dia a Dia, Tus informes y descubre mas',
    'Por la compra de tu plan tienes GRATIS TINDER PLUS. Precio normal $13.900. Para redimirlo responde a este mensaje con la palabra TINDER',
    'Compra $150mil con tu nueva CMR Banco Falabella y te devolvemos $150mil. Pidela en minutos aqui: https://ma.sv/abc',
  ])('ignores what is not a payment: %s', (text) => {
    expect(parseNotice(sms(text))).toBeNull();
  });
});

describe('parseNotice · a bank it has never seen', () => {
  const bankApp = (text: string): RawNotice => ({
    key: `k:${text}`,
    packageName: 'co.com.bancoejemplo.app',
    appName: 'Banco Ejemplo',
    title: 'Compra aprobada',
    text,
    postedAt: POSTED,
  });

  it('reads its app by the wording alone, and says it is not sure', () => {
    expect(
      parseNotice(bankApp('Compraste $45.000 en EXITO con tu tarjeta *1122')),
    ).toEqual({
      bank: null,
      sender: 'Banco Ejemplo',
      confidence: 'generic',
      kind: 'purchase',
      amount: 45000,
      counterpart: 'Exito',
      productHint: '1122',
      cardHint: null,
      occurredOn: '2026-12-15',
    });
  });

  it('reads its text message when it comes from a short number', () => {
    expect(
      parseNotice(
        sms(
          'Banco Ejemplo: Pagaste $80.000 a CLARO desde tu cuenta *4455 el 15/12/2026.',
          '87555',
        ),
      ),
    ).toMatchObject({
      bank: null,
      sender: 'Banco Ejemplo',
      confidence: 'generic',
      kind: 'payment',
      amount: 80000,
      counterpart: 'Claro',
      productHint: '4455',
    });
  });

  it('still refuses what it would have to guess', () => {
    expect(
      parseNotice(bankApp('Tu compra por $45.000 en EXITO fue rechazada')),
    ).toBeNull();
    expect(parseNotice(bankApp('Compraste $45.000 en EXITO. Saldo $900.000'))).toBeNull();
    expect(parseNotice(bankApp('Tienes $45.000 de cupo disponible'))).toBeNull();
  });

  it('keeps Bancolombia by text message as the one format it knows well', () => {
    expect(
      parseNotice(
        sms(
          'Bancolombia: Compraste $15.400,00 en Didi con tu T.Deb *8959, el 15/12/2026 a las 20:15.',
        ),
      ),
    ).toMatchObject({ bank: 'bancolombia', confidence: 'known' });
  });
});
