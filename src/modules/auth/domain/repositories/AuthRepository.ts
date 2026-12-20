import type { Objective } from '@/shared/domain';

import { Email } from '../value-objects/Email';
import { Password } from '../value-objects/Password';
import { User } from '../entities/User';

export type AuthCredentials = {
  email: Email;
  password: Password;
};

export type RegisterCredentials = {
  email: Email;
  password: Password;
};

export type AuthSession = {
  user: User;
  accessToken: string;
  refreshToken: string;
};

/** Partial preferences patch; absent keys keep their stored value. */
export type PreferencesPatch = {
  currency?: string;
  language?: string;
  theme?: string;
  objective?: Objective;
  /** IANA name of the zone the person is in («Europe/Madrid»). */
  timezone?: string;
};

export interface AuthRepository {
  register(credentials: RegisterCredentials): Promise<void>;
  verifyEmail(email: Email, code: string): Promise<AuthSession>;
  resendCode(email: Email): Promise<void>;
  /** Mails a reset code. Silent for unknown addresses, so it cannot be used to probe. */
  forgotPassword(email: Email): Promise<void>;
  /** Sets the new password with the emailed code and signs the person in. */
  resetPassword(email: Email, code: string, newPassword: Password): Promise<AuthSession>;
  login(credentials: AuthCredentials): Promise<AuthSession>;
  refresh(): Promise<AuthSession>;
  logout(): Promise<void>;
  updateDisplayName(displayName: string): Promise<User>;
  updatePreferences(patch: PreferencesPatch): Promise<User>;
  /** Permanently deletes the signed-in account; the password confirms it is them. */
  deleteAccount(password: string): Promise<void>;
  currentSession(): Promise<AuthSession | null>;
}
