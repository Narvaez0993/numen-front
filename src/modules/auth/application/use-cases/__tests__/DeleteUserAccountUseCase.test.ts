import { InMemoryAuthRepository } from '@/modules/auth/infrastructure';

import { DeleteUserAccountUseCase } from '../DeleteUserAccountUseCase';
import { LoginUseCase } from '../LoginUseCase';

async function signedIn() {
  const repo = new InMemoryAuthRepository();
  const login = new LoginUseCase(repo);
  await login.execute({ email: 'demo@deshka.app', password: 'demo1234' });
  return { repo, login, remove: new DeleteUserAccountUseCase(repo) };
}

describe('delete account', () => {
  it('keeps the account and the session when the password is wrong', async () => {
    const { repo, login, remove } = await signedIn();

    const result = await remove.execute({ password: 'otra-clave' });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect((result.error as { code?: string }).code).toBe('auth.wrong_password');
    }
    expect(await repo.currentSession()).not.toBeNull();
    expect(
      (await login.execute({ email: 'demo@deshka.app', password: 'demo1234' })).ok,
    ).toBe(true);
  });

  it('removes the account and the session with the right password', async () => {
    const { repo, login, remove } = await signedIn();

    const result = await remove.execute({ password: 'demo1234' });

    expect(result.ok).toBe(true);
    expect(await repo.currentSession()).toBeNull();
    expect(
      (await login.execute({ email: 'demo@deshka.app', password: 'demo1234' })).ok,
    ).toBe(false);
  });
});
