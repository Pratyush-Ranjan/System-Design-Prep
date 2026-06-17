type Denomination = 100 | 50 | 20 | 10;
export class Card {
  constructor(
    public cardNumber: string,
    public pin: string,
    public accountId: string
  ) {}
}
export class Account {
  constructor(
    public accountId: string,
    public balance: number,
    public cardNumbers: string[] = []
  ) {}
}
class BankService {
  private accounts = new Map<string, Account>();
  private cards = new Map<string, Card>();

  addAccount(account: Account) {
    this.accounts.set(account.accountId, account);
  }

  addCard(card: Card) {
    this.cards.set(card.cardNumber, card);

    const account = this.accounts.get(card.accountId);
    if (account) {
      account.cardNumbers.push(card.cardNumber);
    }
  }

  authenticate(cardNumber: string, pin: string): boolean {
    const card = this.cards.get(cardNumber);
    return !!card && card.pin === pin;
  }

  getAccountByCard(cardNumber: string): Account | null {
    const card = this.cards.get(cardNumber);
    if (!card) return null;
    return this.accounts.get(card.accountId) || null;
  }

  getBalance(cardNumber: string): number {
    return this.getAccountByCard(cardNumber)?.balance || 0;
  }

  debit(cardNumber: string, amount: number): boolean {
    const acc = this.getAccountByCard(cardNumber);
    if (!acc || acc.balance < amount) return false;

    acc.balance -= amount;
    return true;
  }

  credit(cardNumber: string, amount: number): void {
    const acc = this.getAccountByCard(cardNumber);
    if (acc) acc.balance += amount;
  }
}
export class CashInventory {
  private notes: Map<Denomination, number> = new Map([
    [100, 10],
    [50, 10],
    [20, 10],
    [10, 10],
  ]);

  // Check if amount can be dispensed
  canDispense(amount: number): boolean {
    let remaining = amount;

    const sorted = Array.from(this.notes.keys()).sort((a, b) => b - a);

    for (const denom of sorted) {
      const count = this.notes.get(denom)!;
      const needed = Math.min(Math.floor(remaining / denom), count);
      remaining -= needed * denom;
    }

    return remaining === 0;
  }

  // Deduct notes (assumes already validated)
  dispense(amount: number): Map<Denomination, number> {
    let remaining = amount;
    const result = new Map<Denomination, number>();

    const sorted = Array.from(this.notes.keys()).sort((a, b) => b - a);

    for (const denom of sorted) {
      const count = this.notes.get(denom)!;
      const needed = Math.min(Math.floor(remaining / denom), count);

      if (needed > 0) {
        result.set(denom, needed);
        this.notes.set(denom, count - needed);
        remaining -= needed * denom;
      }
    }

    return result;
  }

  deposit(cash: Map<Denomination, number>) {
    for (const [denom, count] of cash) {
      this.notes.set(denom, (this.notes.get(denom) || 0) + count);
    }
  }
}
export class Mutex {
  private locked = false;
  private queue: (() => void)[] = [];

  async acquire(): Promise<void> {
    if (!this.locked) {
      this.locked = true;
      return;
    }

    return new Promise(resolve => this.queue.push(resolve));
  }

  release() {
    if (this.queue.length > 0) {
      const next = this.queue.shift()!;
      next();
    } else {
      this.locked = false;
    }
  }
}
export interface ATMState {
  insertCard(card: Card): void;
  enterPin(pin: string): void;
  withdraw(amount: number): void;
  deposit(amount: number): void;
  checkBalance(): void;
  ejectCard(): void;
}
export class ATM {
  private state: ATMState;
  private currentCard: Card | null = null;

  public readonly bank: BankService;
  public readonly cashInventory: CashInventory;
  public readonly lock = new Mutex();

  constructor(bank: BankService, cashInventory: CashInventory) {
    this.bank = bank;
    this.cashInventory = cashInventory;
    this.state = new IdleState(this);
  }

  setState(state: ATMState) {
    this.state = state;
  }

  setCard(card: Card | null) {
    this.currentCard = card;
  }

  getCard(): Card | null {
    return this.currentCard;
  }

  // Delegate to state
  insertCard(card: Card) { this.state.insertCard(card); }
  enterPin(pin: string) { this.state.enterPin(pin); }
  withdraw(amount: number) { this.state.withdraw(amount); }
  deposit(amount: number) { this.state.deposit(amount); }
  checkBalance() { this.state.checkBalance(); }
  ejectCard() { this.state.ejectCard(); }
}
class IdleState implements ATMState {
  constructor(private atm: ATM) {}

  insertCard(card: Card) {
    this.atm.setCard(card);
    this.atm.setState(new CardInsertedState(this.atm));
    console.log("Card inserted");
  }

  enterPin() { throw new Error("Insert card first"); }
  withdraw() { throw new Error("Insert card first"); }
  deposit() { throw new Error("Insert card first"); }
  checkBalance() { throw new Error("Insert card first"); }
  ejectCard() { throw new Error("No card"); }
}
class CardInsertedState implements ATMState {
  constructor(private atm: ATM) {}

  insertCard() { throw new Error("Card already inserted"); }

  enterPin(pin: string) {
    const card = this.atm.getCard()!;
    if (this.atm.bank.authenticate(card.cardNumber, pin)) {
      this.atm.setState(new AuthenticatedState(this.atm));
      console.log("Authenticated");
    } else {
      console.log("Invalid PIN");
      this.atm.ejectCard();
    }
  }

  withdraw() { throw new Error("Authenticate first"); }
  deposit() { throw new Error("Authenticate first"); }
  checkBalance() { throw new Error("Authenticate first"); }

  ejectCard() {
    this.atm.setCard(null);
    this.atm.setState(new IdleState(this.atm));
    console.log("Card ejected");
  }
}
class AuthenticatedState implements ATMState {
  constructor(private atm: ATM) {}

  insertCard() { throw new Error("Already in session"); }

  async withdraw(amount: number) {
    const card = this.atm.getCard()!;
    await this.atm.lock.acquire();

    try {
      if (!this.atm.cashInventory.canDispense(amount)) {
        console.log("ATM cannot dispense this amount");
        return;
      }

      if (!this.atm.bank.debit(card.cardNumber, amount)) {
        console.log("Insufficient balance");
        return;
      }

      const notes = this.atm.cashInventory.dispense(amount);
      console.log("Dispensed:", notes);

    } finally {
      this.atm.lock.release();
    }
  }

  deposit(amount: number) {
    const card = this.atm.getCard()!;
    const cashMap = new Map<Denomination, number>();
    let remaining = amount;
    const denoms: Denomination[] = [100, 50, 20, 10];
    for (const d of denoms) {
      const count = Math.floor(remaining / d);
      if (count > 0) {
        cashMap.set(d, count);
        remaining -= count * d;
      }
    }
    if (remaining !== 0) {
      console.log("Invalid denomination deposit");
      return;
    }
    this.atm.cashInventory.deposit(cashMap);
    this.atm.bank.credit(card.cardNumber, amount);
    console.log("Deposited:", amount);
  }

  checkBalance() {
    const card = this.atm.getCard()!;
    console.log("Balance:", this.atm.bank.getBalance(card.cardNumber));
  }

  enterPin() { throw new Error("Already authenticated"); }

  ejectCard() {
    this.atm.setCard(null);
    this.atm.setState(new IdleState(this.atm));
    console.log("Session ended");
  }
}

ATM
├── cashInventory (cash)
├── AtmState (interface)
│ ├── IdleState (insertCard)
│ ├── CardInsertedState (enterPin, ejectCard)
│ └── AuthenticatedState (deposit, withdraw, checkBalance, ejectCard)
├── Bank
│ ├── Account
│ └── Card
├── currentCard
└── Mutex
