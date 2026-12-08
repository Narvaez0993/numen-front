import type {
  Account,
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

export interface AccountsRepository {
  /** One read for the whole screen: sources, cards and totals. */
  getOverview(): Promise<AccountsOverview>;
  createAccount(input: NewAccount): Promise<Account>;
  updateAccount(id: string, patch: AccountPatch): Promise<Account>;
  removeAccount(id: string): Promise<void>;
  createCard(input: NewCreditCard): Promise<CreditCard>;
  updateCard(id: string, patch: CreditCardPatch): Promise<CreditCard>;
  removeCard(id: string): Promise<void>;
  /** Never moves the account's balance: nothing happens at the bank. */
  createPocket(input: NewPocket): Promise<Pocket>;
  /** Rename and/or «Pasar plata»: `move` goes between the account's free money and the pocket. */
  updatePocket(id: string, patch: PocketPatch): Promise<Pocket>;
  /** Its balance simply becomes free again. */
  removePocket(id: string): Promise<void>;
}
