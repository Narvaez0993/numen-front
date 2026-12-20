import axios, { AxiosInstance } from 'axios';
import { getLocales } from 'expo-localization';

import type { Objective } from '@/shared/domain';

import { SecureStorage, SecureStorageKeys } from '@/shared/infrastructure/storage';

import {
  AuthCredentials,
  AuthRepository,
  AuthSession,
  Email,
  Password,
  PreferencesPatch,
  RegisterCredentials,
  SessionExpiredError,
  Tier,
  User,
} from '../../domain';
import { mapApiError } from '../mappers/mapApiError';

type AuthResponse = {
  user_id: string;
  email: string;
  display_name: string;
  tier: string;
  language: string;
  currency: string;
  theme: string;
  objective: string | null;
  /** Absent on servers from before time zones were stored. */
  timezone?: string | null;
  access_token: string;
  refresh_token: string;
};

type CurrentUserResponse = {
  user_id: string;
  email: string;
  display_name: string;
  tier: string;
  email_verified: boolean;
  created_at: string;
  language: string;
  currency: string;
  theme: string;
  objective: string | null;
  /** Absent on servers from before time zones were stored. */
  timezone?: string | null;
};

function toUser(data: CurrentUserResponse): User {
  return new User({
    id: data.user_id,
    email: Email.create(data.email),
    displayName: data.display_name,
    tier: data.tier as Tier,
    emailVerified: data.email_verified,
    currency: data.currency,
    objective: data.objective as Objective | null,
    timezone: data.timezone ?? null,
    createdAt: data.created_at ? new Date(data.created_at) : null,
  });
}

export class HttpAuthRepository implements AuthRepository {
  constructor(private readonly http: AxiosInstance) {}

  async register(credentials: RegisterCredentials): Promise<void> {
    try {
      const locale = getLocales()[0];
      await this.http.post('/auth/register', {
        email: credentials.email.value,
        password: credentials.password.value,
        // The device knows its region better than the server does. Anything the
        // server does not support falls back there — a Colombian used to be handed
        // USD in silence and type "1.000.000" meaning pesos.
        language: locale?.languageCode ?? undefined,
        currency: locale?.currencyCode ?? undefined,
      });
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async verifyEmail(email: Email, code: string): Promise<AuthSession> {
    try {
      const { data } = await this.http.post<AuthResponse>('/auth/verify-email', {
        email: email.value,
        code,
      });
      return this.persistSession(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async resendCode(email: Email): Promise<void> {
    try {
      await this.http.post('/auth/resend-code', { email: email.value });
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async forgotPassword(email: Email): Promise<void> {
    try {
      await this.http.post('/auth/forgot-password', { email: email.value });
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async resetPassword(
    email: Email,
    code: string,
    newPassword: Password,
  ): Promise<AuthSession> {
    try {
      const { data } = await this.http.post<AuthResponse>('/auth/reset-password', {
        email: email.value,
        code,
        new_password: newPassword.value,
      });
      return this.persistSession(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async login(credentials: AuthCredentials): Promise<AuthSession> {
    try {
      const { data } = await this.http.post<AuthResponse>('/auth/login', {
        email: credentials.email.value,
        password: credentials.password.value,
      });
      return this.persistSession(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async refresh(): Promise<AuthSession> {
    const refreshToken = await SecureStorage.get(SecureStorageKeys.refreshToken);
    if (!refreshToken) {
      throw new SessionExpiredError();
    }
    try {
      const { data } = await this.http.post<AuthResponse>('/auth/refresh', {
        refresh_token: refreshToken,
      });
      return this.persistSession(data);
    } catch (error) {
      await this.clearTokens();
      throw mapApiError(error);
    }
  }

  async logout(): Promise<void> {
    const refreshToken = await SecureStorage.get(SecureStorageKeys.refreshToken);
    if (refreshToken) {
      try {
        await this.http.post('/auth/logout', { refresh_token: refreshToken });
      } catch {
        // Revoking best-effort; local tokens are cleared regardless.
      }
    }
    await this.clearTokens();
  }

  async updateDisplayName(displayName: string): Promise<User> {
    try {
      const { data } = await this.http.patch<CurrentUserResponse>('/auth/me', {
        display_name: displayName,
      });
      return toUser(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async updatePreferences(patch: PreferencesPatch): Promise<User> {
    try {
      const { data } = await this.http.patch<CurrentUserResponse>(
        '/auth/me/preferences',
        {
          currency: patch.currency,
          language: patch.language,
          theme: patch.theme,
          objective: patch.objective,
          timezone: patch.timezone,
        },
      );
      return toUser(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async deleteAccount(password: string): Promise<void> {
    try {
      await this.http.post('/auth/delete-account', { password });
    } catch (error) {
      // The answer can get lost on the way back with the account already erased,
      // and erasing cannot be undone: ask before telling the person it failed.
      const unanswered = axios.isAxiosError(error) && !error.response;
      if (!unanswered || !(await this.accountIsGone())) {
        throw mapApiError(error);
      }
    }
    // The server revoked every token with the account; keeping ours would only
    // earn a failed refresh on the next launch.
    await this.clearTokens();
  }

  /** True only when the server itself says nobody is behind this session any more. */
  private async accountIsGone(): Promise<boolean> {
    try {
      await this.http.get('/auth/me');
      return false;
    } catch (error) {
      return axios.isAxiosError(error) && error.response?.status === 401;
    }
  }

  async currentSession(): Promise<AuthSession | null> {
    const [accessToken, refreshToken] = await Promise.all([
      SecureStorage.get(SecureStorageKeys.accessToken),
      SecureStorage.get(SecureStorageKeys.refreshToken),
    ]);
    if (!accessToken || !refreshToken) {
      return null;
    }
    try {
      const { data } = await this.http.get<CurrentUserResponse>('/auth/me');
      return { user: toUser(data), accessToken, refreshToken };
    } catch {
      return null;
    }
  }

  private async persistSession(data: AuthResponse): Promise<AuthSession> {
    await SecureStorage.set(SecureStorageKeys.accessToken, data.access_token);
    await SecureStorage.set(SecureStorageKeys.refreshToken, data.refresh_token);
    return {
      user: new User({
        id: data.user_id,
        email: Email.create(data.email),
        displayName: data.display_name,
        tier: data.tier as Tier,
        emailVerified: true,
        currency: data.currency,
        objective: data.objective as Objective | null,
        timezone: data.timezone ?? null,
      }),
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
    };
  }

  private async clearTokens(): Promise<void> {
    await SecureStorage.remove(SecureStorageKeys.accessToken);
    await SecureStorage.remove(SecureStorageKeys.refreshToken);
  }
}
