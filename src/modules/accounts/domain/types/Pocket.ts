/**
 * A slice of an account, inside the app.
 *
 * A pocket **never moves the account's balance**: creating one, moving money into it or
 * deleting it changes nothing at the bank, and the account keeps showing what the bank
 * shows. `allocated` is only what the user set aside; what has been spent from it is read
 * off the expenses that carry its id.
 *
 * Every figure is derived by the server and is an integer in the currency's minor unit.
 */
export type Pocket = {
  id: string;
  accountId: string;
  name: string;
  /** Everything the user put in, over time. */
  allocated: number;
  /** Everything spent from it, over all time — not just this month. */
  spent: number;
  /** `allocated − spent`. Negative is possible when it was overspent. */
  balance: number;
};

export type NewPocket = {
  accountId: string;
  name: string;
  /** What leaves the account's free money for this pocket; `0` is allowed. */
  amount: number;
};

/** Absent keys keep their stored value. `move` is signed: `+` in, `−` back to free. */
export type PocketPatch = {
  name?: string;
  move?: number;
};
