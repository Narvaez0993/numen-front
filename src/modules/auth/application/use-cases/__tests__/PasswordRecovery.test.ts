import { InMemoryAuthRepository } from '@/modules/auth/infrastructure';

import { ForgotPasswordUseCase } from '../ForgotPasswordUseCase';
import { LoginUseCase } from '../LoginUseCase';
import { ResetPasswordUseCase } from '../ResetPasswordUseCase';

function setup() {
  const repo = new InMemoryAuthRepository();
  return {
    forgot: new ForgotPasswordUseCase(repo),
    reset: new ResetPasswordUseCase(repo),
    login: new LoginUseCase(repo),
  };
}

describe('forgot password', () => {
  it('answers the same for an address nobody registered', async () => {
    const { forgot } = setup();

    const result = await forgot.execute({ email: 'nobody@deshka.app' });

    expect(result.ok).toBe(true);
  });
});

describe('reset password', () => {
  it('signs in with the new password and replaces the old one', async () => {
    const { reset, login } = setup();

    const result = await reset.execute({
      email: 'demo@deshka.app',
      code: ' 123456 ',
      newPassword: 'nueva-clave-1',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.email).toBe('demo@deshka.app');
      expect(result.value.accessToken).toMatch(/^dev-access-/);
    }
    expect(
      (await login.execute({ email: 'demo@deshka.app', password: 'nueva-clave-1' })).ok,
    ).toBe(true);
    expect(
      (await login.execute({ email: 'demo@deshka.app', password: 'demo1234' })).ok,
    ).toBe(false);
  });

  it('refuses a wrong code and keeps the old password', async () => {
    const { reset, login } = setup();

    const result = await reset.execute({
      email: 'demo@deshka.app',
      code: '000000',
      newPassword: 'nueva-clave-1',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect((result.error as { code?: string }).code).toBe(
        'auth.verification_code_invalid',
      );
    }
    expect(
      (await login.execute({ email: 'demo@deshka.app', password: 'demo1234' })).ok,
    ).toBe(true);
  });

  it('refuses a weak password before asking the server', async () => {
    const { reset } = setup();

    const result = await reset.execute({
      email: 'demo@deshka.app',
      code: '123456',
      newPassword: 'corta',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect((result.error as { code?: string }).code).toBe('auth.weak_password');
    }
  });
});
