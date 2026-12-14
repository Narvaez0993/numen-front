/**
 * Deleting the account cannot be undone, so an answer that never arrives is not
 * read as «it failed»: the server is asked whether the account is still there.
 */

import { AxiosError, AxiosHeaders, type AxiosInstance } from 'axios';

import { HttpAuthRepository } from '../HttpAuthRepository';

const mockRemove = jest.fn(async (_key: string) => undefined);
jest.mock('@/shared/infrastructure/storage', () => ({
  SecureStorageKeys: { accessToken: 'accessToken', refreshToken: 'refreshToken' },
  SecureStorage: { remove: (key: string) => mockRemove(key) },
}));

const noAnswer = () => new AxiosError('timeout of 15000ms exceeded', 'ECONNABORTED');

const answered = (status: number) =>
  new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    data: { code: 'common.unauthorized' },
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

function repository(me: () => Promise<unknown>) {
  const http = {
    post: jest.fn(async () => {
      throw noAnswer();
    }),
    get: jest.fn(me),
  };
  return { http, repo: new HttpAuthRepository(http as unknown as AxiosInstance) };
}

beforeEach(() => mockRemove.mockClear());

describe('deleteAccount when the answer gets lost', () => {
  it('counts as deleted when the server no longer knows the session', async () => {
    const { http, repo } = repository(async () => {
      throw answered(401);
    });

    await expect(repo.deleteAccount('demo1234')).resolves.toBeUndefined();

    expect(http.get).toHaveBeenCalledWith('/auth/me');
    expect(mockRemove).toHaveBeenCalledTimes(2);
  });

  it('fails, and keeps the session, when the account is still there', async () => {
    const { repo } = repository(async () => ({ data: {} }));

    await expect(repo.deleteAccount('demo1234')).rejects.toThrow();

    expect(mockRemove).not.toHaveBeenCalled();
  });
});
