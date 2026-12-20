import { AxiosInstance } from 'axios';

import type { AccentColor } from '@/shared/domain';
import { safeCurrency } from '@/shared/infrastructure/currency/homeCurrency';

import type { AccountsRepository } from '../../application';
import type {
  Account,
  AccountKind,
  AccountPatch,
  AccountsOverview,
  CreditCard,
  CreditCardPatch,
  NewAccount,
  NewCreditCard,
  NewPocket,
  Pocket,
  PocketPatch,
} from '../../domain';
import { mapApiError } from '../mappers/mapApiError';

type AccountResponse = {
  id: string;
  kind: string;
  name: string;
  sub: string;
  icon: string;
  color: string;
  currency: string;
  balance: number;
  /** Absent on create/update answers until the API nests them everywhere. */
  pockets?: PocketResponse[];
  free?: number;
};

type PocketResponse = {
  id: string;
  account_id: string;
  name: string;
  allocated: number;
  spent: number;
  balance: number;
};

type CreditCardResponse = {
  id: string;
  name: string;
  icon: string;
  color: string;
  currency: string;
  debt: number;
  limit: number;
  cutoff_day: number;
  due_day: number | null;
};

type OverviewResponse = {
  currency: string;
  accounts: AccountResponse[];
  credit_cards: CreditCardResponse[];
  debit_total: number;
  cash_total: number;
  tc_debt: number;
  net_balance: number;
  accounts_count: number;
  credit_cards_count: number;
};

export class HttpAccountsRepository implements AccountsRepository {
  constructor(private readonly http: AxiosInstance) {}

  async getOverview(): Promise<AccountsOverview> {
    try {
      const { data } = await this.http.get<OverviewResponse>('/accounts/overview');
      return {
        currency: safeCurrency(data.currency),
        accounts: data.accounts.map(toAccount),
        creditCards: data.credit_cards.map(toCreditCard),
        debitTotal: data.debit_total,
        cashTotal: data.cash_total,
        tcDebt: data.tc_debt,
        netBalance: data.net_balance,
        accountsCount: data.accounts_count,
        creditCardsCount: data.credit_cards_count,
      };
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async createAccount(input: NewAccount): Promise<Account> {
    try {
      const { data } = await this.http.post<AccountResponse>('/accounts', {
        kind: input.kind,
        name: input.name,
        sub: input.sub,
        icon: input.icon,
        color: input.color,
        balance: input.balance,
      });
      return toAccount(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async updateAccount(id: string, patch: AccountPatch): Promise<Account> {
    try {
      const { data } = await this.http.patch<AccountResponse>(`/accounts/${id}`, {
        name: patch.name,
        sub: patch.sub,
        icon: patch.icon,
        color: patch.color,
        balance: patch.balance,
      });
      return toAccount(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async removeAccount(id: string): Promise<void> {
    try {
      await this.http.delete(`/accounts/${id}`);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async createPocket(input: NewPocket): Promise<Pocket> {
    try {
      const { data } = await this.http.post<PocketResponse>(
        `/accounts/${input.accountId}/pockets`,
        { name: input.name, amount: input.amount },
      );
      return toPocket(data, input.accountId);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async updatePocket(id: string, patch: PocketPatch): Promise<Pocket> {
    try {
      const { data } = await this.http.patch<PocketResponse>(`/accounts/pockets/${id}`, {
        name: patch.name,
        move: patch.move,
      });
      return toPocket(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async removePocket(id: string): Promise<void> {
    try {
      await this.http.delete(`/accounts/pockets/${id}`);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async createCard(input: NewCreditCard): Promise<CreditCard> {
    try {
      const { data } = await this.http.post<CreditCardResponse>('/credit-cards', {
        name: input.name,
        icon: input.icon,
        color: input.color,
        debt: input.debt,
        limit: input.limit,
        cutoff_day: input.cutoffDay,
        due_day: input.dueDay,
      });
      return toCreditCard(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async updateCard(id: string, patch: CreditCardPatch): Promise<CreditCard> {
    try {
      const { data } = await this.http.patch<CreditCardResponse>(`/credit-cards/${id}`, {
        name: patch.name,
        icon: patch.icon,
        color: patch.color,
        debt: patch.debt,
        limit: patch.limit,
        cutoff_day: patch.cutoffDay,
        due_day: patch.dueDay,
      });
      return toCreditCard(data);
    } catch (error) {
      throw mapApiError(error);
    }
  }

  async removeCard(id: string): Promise<void> {
    try {
      await this.http.delete(`/credit-cards/${id}`);
    } catch (error) {
      throw mapApiError(error);
    }
  }
}

function toAccount(dto: AccountResponse): Account {
  return {
    id: dto.id,
    kind: dto.kind as AccountKind,
    name: dto.name,
    sub: dto.sub,
    icon: dto.icon,
    color: dto.color as AccentColor,
    currency: safeCurrency(dto.currency),
    balance: dto.balance,
    pockets: (dto.pockets ?? []).map((pocket) => toPocket(pocket, dto.id)),
    free:
      dto.free ??
      dto.balance - (dto.pockets ?? []).reduce((s, p) => s + Math.max(0, p.balance), 0),
  };
}

function toPocket(dto: PocketResponse, accountId?: string): Pocket {
  return {
    id: dto.id,
    accountId: dto.account_id ?? accountId ?? '',
    name: dto.name,
    allocated: dto.allocated,
    spent: dto.spent,
    balance: dto.balance,
  };
}

function toCreditCard(dto: CreditCardResponse): CreditCard {
  return {
    id: dto.id,
    name: dto.name,
    icon: dto.icon,
    color: dto.color as AccentColor,
    currency: safeCurrency(dto.currency),
    debt: dto.debt,
    limit: dto.limit,
    cutoffDay: dto.cutoff_day,
    dueDay: dto.due_day,
  };
}
