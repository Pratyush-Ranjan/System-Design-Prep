enum GameStatus {
  NOT_STARTED,
  RUNNING,
  FINISHED,
}

class Player {
  private readonly name: string;
  private position: number;

  constructor(name: string) {
    this.name = name;
    this.position = 0;
  }

  getName(): string {
    return this.name;
  }

  getPosition(): number {
    return this.position;
  }

  setPosition(position: number): void {
    this.position = position;
  }
}

abstract class BoardEntity {
  private readonly start: number;
  private readonly end: number;

  constructor(start: number, end: number) {
    this.start = start;
    this.end = end;
  }

  getStart(): number {
    return this.start;
  }

  getEnd(): number {
    return this.end;
  }
}

class Snake extends BoardEntity {
  constructor(start: number, end: number) {
    super(start, end);
    if (start <= end) {
      throw new Error("Snake head must be at a higher position than its tail.");
    }
  }
}

class Ladder extends BoardEntity {
  constructor(start: number, end: number) {
    super(start, end);
    if (start >= end) {
      throw new Error(
        "Ladder bottom must be at a lower position than its top."
      );
    }
  }
}

class Dice {
  private readonly minValue: number;
  private readonly maxValue: number;

  constructor(minValue: number, maxValue: number) {
    this.minValue = minValue;
    this.maxValue = maxValue;
  }

  roll(): number {
    return (
      Math.floor(
        Math.random() * (this.maxValue - this.minValue + 1) + this.minValue
      )
    );
  }
}

class Board {
  private readonly size: number;
  private readonly snakesAndLadders: Map<number, number>;

  constructor(size: number, entities: BoardEntity[]) {
    this.size = size;
    this.snakesAndLadders = new Map();

    for (const entity of entities) {
      this.snakesAndLadders.set(entity.getStart(), entity.getEnd());
    }
  }

  getSize(): number {
    return this.size;
  }

  getFinalPosition(position: number): number {
    return this.snakesAndLadders.get(position) ?? position;
  }
}

class Game {
  private readonly board: Board;
  private readonly players: Player[];
  private readonly dice: Dice;
  private status: GameStatus;
  private winner: Player | null;

  private constructor(builder: Game.Builder) {
    this.board = builder.board!;
    this.players = [...builder.players!];
    this.dice = builder.dice!;
    this.status = GameStatus.NOT_STARTED;
    this.winner = null;
  }

  play(): void {
    if (this.players.length < 2) {
      console.log("Cannot start game. At least 2 players are required.");
      return;
    }

    this.status = GameStatus.RUNNING;
    console.log("Game started!");

    let currentIndex = 0;

    while (this.status === GameStatus.RUNNING) {
      const currentPlayer = this.players[currentIndex];
      this.takeTurn(currentPlayer);

      if (this.status === GameStatus.RUNNING) {
        currentIndex = (currentIndex + 1) % this.players.length;
      }
    }

    console.log("Game Finished!");
    if (this.winner !== null) {
      console.log(`The winner is ${this.winner.getName()}!`);
    }
  }

  private takeTurn(player: Player): void {
    const roll = this.dice.roll();
    console.log(`\n${player.getName()}'s turn. Rolled a ${roll}.`);

    const currentPosition = player.getPosition();
    const nextPosition = currentPosition + roll;

    // Check if overshooting the board
    if (nextPosition > this.board.getSize()) {
      console.log(
        `Oops, ${player.getName()} needs to land exactly on ${this.board.getSize()}. Turn skipped.`
      );
      return;
    }

    // Check for win
    if (nextPosition === this.board.getSize()) {
      player.setPosition(nextPosition);
      this.winner = player;
      this.status = GameStatus.FINISHED;
      console.log(
        `Hooray! ${player.getName()} reached the final square ${this.board.getSize()} and won!`
      );
      return;
    }

    // Apply snake or ladder if present
    const finalPosition = this.board.getFinalPosition(nextPosition);

    if (finalPosition > nextPosition) {
      console.log(
        `Wow! ${player.getName()} found a ladder at ${nextPosition} and climbed to ${finalPosition}.`
      );
    } else if (finalPosition < nextPosition) {
      console.log(
        `Oh no! ${player.getName()} was bitten by a snake at ${nextPosition} and slid down to ${finalPosition}.`
      );
    } else {
      console.log(
        `${player.getName()} moved from ${currentPosition} to ${finalPosition}.`
      );
    }

    player.setPosition(finalPosition);

    // Extra turn for rolling 6
    if (roll === 6) {
      console.log(`${player.getName()} rolled a 6 and gets another turn!`);
      this.takeTurn(player);
    }
  }

  static Builder = class Builder {
    board?: Board;
    players?: Player[];
    dice?: Dice;

    setBoard(boardSize: number, boardEntities: BoardEntity[]): this {
      this.board = new Board(boardSize, boardEntities);
      return this;
    }

    setPlayers(playerNames: string[]): this {
      this.players = playerNames.map((name) => new Player(name));
      return this;
    }

    setDice(dice: Dice): this {
      this.dice = dice;
      return this;
    }

    build(): Game {
      if (!this.board || !this.players || !this.dice) {
        throw new Error("Board, Players, and Dice must be set.");
      }
      return new Game(this);
    }
  };
}

// Demo
const boardEntities: BoardEntity[] = [
  new Snake(17, 7),
  new Snake(54, 34),
  new Snake(62, 19),
  new Snake(98, 79),
  new Ladder(3, 38),
  new Ladder(24, 33),
  new Ladder(42, 93),
  new Ladder(72, 84),
];

const playerNames = ["Alice", "Bob", "Charlie"];

const game = new Game.Builder()
  .setBoard(100, boardEntities)
  .setPlayers(playerNames)
  .setDice(new Dice(1, 6))
  .build();

game.play();

Game
├── Board
    ├── BoardEntities
    │ ├── snake (start, end)
    │ └── ladder (start, end)
├── Player
└── Dice
