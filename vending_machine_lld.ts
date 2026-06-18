enum Coin {
  ONE = 1,
  FIVE = 5,
  TEN = 10
}
class Item {
  constructor(
    public code: string,
    public name: string,
    public price: number,
    public quantity: number
  ) {}
}
class Inventory {
  private items = new Map<string, Item>();

  addItem(item: Item) {
    this.items.set(item.code, item);
  }

  restock(code: string, qty: number) {
    const item = this.items.get(code);
    if (item) item.quantity += qty;
  }

  getItem(code: string): Item | null {
    return this.items.get(code) || null;
  }

  getAllItems(): Item[] {
    return Array.from(this.items.values());
  }

  deductItem(code: string): boolean {
    const item = this.items.get(code);
    if (!item || item.quantity <= 0) return false;

    item.quantity--;
    return true;
  }
}
type Denomination = 1 | 5 | 10;

class CoinInventory {
  private coins: Map<Denomination, number> = new Map([
    [10, 10],
    [5, 10],
    [1, 10],
  ]);

  addCoins(inserted: Map<Denomination, number>) {
    for (const [coin, count] of inserted) {
      this.coins.set(coin, (this.coins.get(coin) || 0) + count);
    }
  }

  canReturnChange(amount: number): boolean {
    let remaining = amount;
    const sorted = [10, 5, 1] as Denomination[];

    for (const coin of sorted) {
      const count = this.coins.get(coin)!;
      const needed = Math.min(Math.floor(remaining / coin), count);
      remaining -= needed * coin;
    }

    return remaining === 0;
  }

  getChange(amount: number): Map<Denomination, number> {
    let remaining = amount;
    const result = new Map<Denomination, number>();

    const sorted = [10, 5, 1] as Denomination[];

    for (const coin of sorted) {
      const count = this.coins.get(coin)!;
      const needed = Math.min(Math.floor(remaining / coin), count);

      if (needed > 0) {
        result.set(coin, needed);
        this.coins.set(coin, count - needed);
        remaining -= needed * coin;
      }
    }

    return result;
  }
}
interface State {
  insertCoin(coin: Coin): void;
  selectItem(code: string): void;
  cancel(): void;
  addStock(code: string, quantity: number): void;
}
class VendingMachine {
  private state: State;
  public inventory = new Inventory();
  public coinInventory = new CoinInventory();
  public insertedAmount = 0;
  public selectedItem: Item | null = null;
  public isBusy = false;

  constructor() {
    this.state = new IdleState(this);
  }

  setState(state: State) {
    this.state = state;
  }

  insertCoin(coin: Coin) {
    if (this.isBusy) return console.log("Machine busy");
    this.state.insertCoin(coin);
  }

  selectItem(code: string) {
    if (this.isBusy) return console.log("Machine busy");
    this.state.selectItem(code);
  }

  addStock(code: string, quantity: number) {
    if (this.isBusy) return console.log("Machine busy");
    this.state.addStock(code, quantity);
  }

  cancel() {
    this.state.cancel();
  }
}
class IdleState implements State {
  constructor(private vm: VendingMachine) {}

  insertCoin(coin: Denomination) {
  this.insertedAmount += coin;
  console.log("Inserted:", this.insertedAmount);
}

  selectItem() {
    console.log("Insert money first");
  }

  cancel() {
    console.log("Nothing to cancel");
  }

  addStock(code: string, quantity: number){
    this.vm.inventory.restock(code, quantity);
  }
}
class ItemSelectedState implements State {
  constructor(private vm: VendingMachine) {}

  insertCoin(coin: Coin) {
    this.insertedAmount += coin;
    console.log("Inserted:", this.insertedAmount);
  }

  selectItem(code: string) {
    const item = this.vm.selectedItem!;
    const item = this.vm.inventory.getItem(code);

    if (!item) {
      console.log("Invalid item - Choose any other item");
      return;
    }
    if (item.quantity <= 0) {
      console.log("Out of stock");
      this.cancel();
      return;
    }
    this.vm.selectedItem = item;
    const amount = this.insertedAmount;

    if (amount < item.price) {
      console.log(`Need ${item.price - amount} more`);
      return;
    }

    this.vm.setState(new DispensingState(this.vm));
    this.vm.selectItem(code); // proceed
  }

  cancel() {
    console.log("Refunded:", this.insertedAmount);
    this.insertedAmount = 0;
    this.vm.setState(new IdleState(this.vm));
  }

  addStock(code: string, quantity: number) {
    console.log("Item already selected - Machine busy");
  }
}
class DispensingState implements State {
  constructor(private vm: VendingMachine) {}
  
  insertCoin() {}

  selectItem() {
      const item = this.vm.selectedItem!;
      const amount = this.vm.insertedAmount;
      this.vm.isBusy = true;
      try {
        const changeAmount = amount - item.price;
        const insertedCoins = amountToCoins(amount);
        this.vm.coinInventory.addCoins(insertedCoins);
        if (!this.vm.coinInventory.canReturnChange(changeAmount))
        {
          console.log("Cannot return change. Refunding...");
          this.rollback(insertedCoins);
          this.cancel();
          return;
        }
        this.vm.inventory.deductItem(item.code);
        const change = this.vm.coinInventory.getChange(changeAmount);
        console.log("Dispensed:", item.name);
        console.log("Change:", change);
        this.vm.insertedAmount = 0;
        this.vm.selectedItem = null;
      } finally {
        this.vm.isBusy = false;
        this.vm.setState(new IdleState(this.vm));
      }
  }

  cancel() {
    console.log("Refunded:", this.insertedAmount);
    this.insertedAmount = 0;
    this.vm.setState(new IdleState(this.vm));
  }

  private rollback(insertedMap: Map<Denomination, number>) {
    for (const [coin, count] of insertedMap) {
      this.vm.coinInventory.addCoins(
        new Map([[coin, -count]])
      );
    }
  }
}

VendingMachine
├── coinInventory (Coin)
├── State (interface)
│ ├── IdleState (insertCoin)
│ ├── ItemSelectState (insertCoin [more], selectitem, cancel [item not available, not more coin])
│ └── DispenseState (selectItem, cancel, rollback)
├── ItemInventory
│ └── Item
├── inserted amount (current)
└── selected item (current)
