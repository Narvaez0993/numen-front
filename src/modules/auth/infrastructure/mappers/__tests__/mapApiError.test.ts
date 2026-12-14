import { AxiosError } from 'axios';

import { EmailDeliveryError, WrongPasswordError } from '../../../domain';
import { mapApiError } from '../mapApiError';

function apiError(code: string) {
  return new AxiosError('failed', undefined, undefined, undefined, {
    status: 503,
    statusText: '',
    headers: {},
    config: {} as never,
    data: { code, message: 'server text' },
  });
}

describe('mapApiError', () => {
  it('turns a failed email delivery into its domain error', () => {
    expect(mapApiError(apiError('auth.email_delivery_failed'))).toBeInstanceOf(
      EmailDeliveryError,
    );
  });

  it('turns a wrong password into its domain error', () => {
    expect(mapApiError(apiError('auth.wrong_password'))).toBeInstanceOf(
      WrongPasswordError,
    );
  });
});
