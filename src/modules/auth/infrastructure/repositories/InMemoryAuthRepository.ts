import {
  AuthCredentials,
  AuthRepository,
  AuthSession,
  Email,
  InvalidCodeError,
  InvalidCredentialsError,
  Password,
  PreferencesPatch,
  RegisterCredentials,
  SessionExpiredError,
  User,
  WrongPasswordError,
} from '../../domain';

type SeedUser = {
  user: User;
  password: string;
};

const DEV_CODE = '123456';

const seedUsers: SeedUser[] = [
  {
    user: new User({
      id: 'usr-1',
      email: Email.create('demo@deshka.app'),
      displayName: 'Demo',
      tier: 'free',
      emailVerified: true,
    }),
    password: 'demo1234',
  },
];

export class InMemoryAuthRepository implements AuthRepository {
  // A copy per instance: resetting or deleting must not leak between tests.
  private accounts: SeedUser[] = seedUsers.map((entry) => ({ ...entry }));
  private session: AuthSession | null = null;
  private pending = new Map<string, { password: string }>();

  async register(credentials: RegisterCredentials): Promise<void> {
    this.pending.set(credentials.email.value, {
      password: credentials.password.value,
    });
  }

  async verifyEmail(email: Email, code: string): Promise<AuthSession> {
    const registered = this.pending.get(email.value);
    if (!registered || code !== DEV_CODE) {
      throw new InvalidCodeError();
    }
    // The name is set later via `updateDisplayName`, after verification.
    const user = new User({
      id: `usr-${this.pending.size + 1}`,
      email,
      displayName: '',
      tier: 'free',
      emailVerified: true,
    });
    this.accounts.push({ user, password: registered.password });
    this.session = this.issue(user);
    return this.session;
  }

  async resendCode(): Promise<void> {
    // No-op in memory; the dev code never changes.
  }

  async forgotPassword(): Promise<void> {
    // Silent whether or not the address exists, as the server is.
  }

  async resetPassword(
    email: Email,
    code: string,
    newPassword: Password,
  ): Promise<AuthSession> {
    const account = this.accounts.find((entry) => entry.user.email.equals(email));
    // An unknown address answers like a wrong code, so it cannot be probed.
    if (!account || code !== DEV_CODE) {
      throw new InvalidCodeError();
    }
    account.password = newPassword.value;
    this.session = this.issue(account.user);
    return this.session;
  }

  async login(credentials: AuthCredentials): Promise<AuthSession> {
    const match = this.accounts.find(
      (entry) =>
        entry.user.email.equals(credentials.email) &&
        entry.password === credentials.password.value,
    );
    if (!match) {
      throw new InvalidCredentialsError();
    }
    this.session = this.issue(match.user);
    return this.session;
  }

  async refresh(): Promise<AuthSession> {
    if (!this.session) {
      throw new SessionExpiredError();
    }
    this.session = this.issue(this.session.user);
    return this.session;
  }

  async logout(): Promise<void> {
    this.session = null;
  }

  async updateDisplayName(displayName: string): Promise<User> {
    if (!this.session) {
      throw new SessionExpiredError();
    }
    const current = this.session.user;
    const updated = new User({
      id: current.id,
      email: current.email,
      displayName,
      tier: current.tier,
      emailVerified: current.emailVerified,
      currency: current.currency,
    });
    this.session = { ...this.session, user: updated };
    return updated;
  }

  async updatePreferences(patch: PreferencesPatch): Promise<User> {
    if (!this.session) {
      throw new SessionExpiredError();
    }
    const current = this.session.user;
    const updated = new User({
      id: current.id,
      email: current.email,
      displayName: current.displayName,
      tier: current.tier,
      emailVerified: current.emailVerified,
      currency: patch.currency ?? current.currency,
      objective: patch.objective ?? current.objective,
      timezone: patch.timezone ?? current.timezone,
    });
    this.session = { ...this.session, user: updated };
    return updated;
  }

  async deleteAccount(password: string): Promise<void> {
    const account = this.accounts.find(
      (entry) => entry.user.id === this.session?.user.id,
    );
    if (!account) {
      throw new SessionExpiredError();
    }
    if (account.password !== password) {
      throw new WrongPasswordError();
    }
    this.accounts = this.accounts.filter((entry) => entry !== account);
    this.session = null;
  }

  async currentSession(): Promise<AuthSession | null> {
    return this.session;
  }

  private issue(user: User): AuthSession {
    return {
      user,
      accessToken: `dev-access-${user.id}`,
      refreshToken: `dev-refresh-${user.id}`,
    };
  }
}
