enum Symbol {
    X = "X",
    O = "O",
    EMPTY = "_",
}

const DISPLAY_CHARS: Record<Symbol, string> = {
    [Symbol.X]: "X",
    [Symbol.O]: "O",
    [Symbol.EMPTY]: "_",
};

function getDisplayChar(symbol: Symbol): string {
    return DISPLAY_CHARS[symbol];
}

enum GameStatus {
    IN_PROGRESS = "IN_PROGRESS",
    WINNER_X = "WINNER_X",
    WINNER_O = "WINNER_O",
    DRAW = "DRAW",
}

class Player {
    private readonly _name: string;
    private readonly _symbol: Symbol;

    constructor(name: string, symbol: Symbol) {
        if (symbol === Symbol.EMPTY) {
            throw new Error("Player cannot have EMPTY symbol");
        }
        this._name = name;
        this._symbol = symbol;
    }

    get name(): string {
        return this._name;
    }

    get symbol(): Symbol {
        return this._symbol;
    }

    toString(): string {
        return `${this._name} (${getDisplayChar(this._symbol)})`;
    }
}

class Cell {
    private _symbol: Symbol;

    constructor() {
        this._symbol = Symbol.EMPTY;
    }

    get symbol(): Symbol {
        return this._symbol;
    }

    set symbol(value: Symbol) {
        this._symbol = value;
    }

    isEmpty(): boolean {
        return this._symbol === Symbol.EMPTY;
    }
}

interface GameObserver {
    update(game: Game): void;
}

class Scoreboard implements GameObserver {
    private readonly scores: Map<string, number>;

    constructor() {
        this.scores = new Map();
    }

    update(game: Game): void {
        const winner = game.getWinner();
        if (winner !== null) {
            this.recordWin(winner);
            console.log(`Scoreboard updated: ${winner.name} wins!`);
        }
    }

    recordWin(player: Player): void {
        const currentScore = this.scores.get(player.name) ?? 0;
        this.scores.set(player.name, currentScore + 1);
    }

    getScore(playerName: string): number {
        return this.scores.get(playerName) ?? 0;
    }

    printScoreboard(): void {
        console.log("\n===== SCOREBOARD =====");
        if (this.scores.size === 0) {
            console.log("No games played yet.");
        } else {
            this.scores.forEach((score, name) => {
                console.log(`${name}: ${score} wins`);
            });
        }
        console.log("======================\n");
    }
}


interface WinningStrategy {
    checkWin(board: Board, row: number, col: number, symbol: Symbol): boolean;
}

class RowWinningStrategy implements WinningStrategy {
    checkWin(board: Board, row: number, col: number, symbol: Symbol): boolean {
        const size = board.size;
        for (let c = 0; c < size; c++) {
            if (board.getCell(row, c).symbol !== symbol) {
                return false;
            }
        }
        return true;
    }
}

class ColumnWinningStrategy implements WinningStrategy {
    checkWin(board: Board, row: number, col: number, symbol: Symbol): boolean {
        const size = board.size;
        for (let r = 0; r < size; r++) {
            if (board.getCell(r, col).symbol !== symbol) {
                return false;
            }
        }
        return true;
    }
}

class DiagonalWinningStrategy implements WinningStrategy {
    checkWin(board: Board, row: number, col: number, symbol: Symbol): boolean {
        const size = board.size;

        // Check main diagonal (top-left to bottom-right)
        let mainDiagonalWin = true;
        for (let i = 0; i < size; i++) {
            if (board.getCell(i, i).symbol !== symbol) {
                mainDiagonalWin = false;
                break;
            }
        }
        if (mainDiagonalWin) return true;

        // Check anti-diagonal (top-right to bottom-left)
        for (let i = 0; i < size; i++) {
            if (board.getCell(i, size - 1 - i).symbol !== symbol) {
                return false;
            }
        }
        return true;
    }
}

class Board {
    private readonly grid: Cell[][];
    private readonly _size: number;

    constructor(size: number) {
        this._size = size;
        this.grid = [];
        this.initializeBoard();
    }

    private initializeBoard(): void {
        for (let i = 0; i < this._size; i++) {
            this.grid[i] = [];
            for (let j = 0; j < this._size; j++) {
                this.grid[i][j] = new Cell();
            }
        }
    }

    placeSymbol(row: number, col: number, symbol: Symbol): void {
        this.validatePosition(row, col);
        this.grid[row][col].symbol = symbol;
    }

    isCellEmpty(row: number, col: number): boolean {
        this.validatePosition(row, col);
        return this.grid[row][col].isEmpty();
    }

    isFull(): boolean {
        for (let i = 0; i < this._size; i++) {
            for (let j = 0; j < this._size; j++) {
                if (this.grid[i][j].isEmpty()) {
                    return false;
                }
            }
        }
        return true;
    }

    getCell(row: number, col: number): Cell {
        this.validatePosition(row, col);
        return this.grid[row][col];
    }

    get size(): number {
        return this._size;
    }

    private validatePosition(row: number, col: number): void {
        if (row < 0 || row >= this._size || col < 0 || col >= this._size) {
            throw new InvalidMoveError(
                `Position (${row}, ${col}) is out of bounds`
            );
        }
    }

    printBoard(): void {
        console.log();
        for (let i = 0; i < this._size; i++) {
            const row: string[] = [];
            for (let j = 0; j < this._size; j++) {
                row.push(` ${getDisplayChar(this.grid[i][j].symbol)} `);
            }
            console.log(row.join("|"));
            if (i < this._size - 1) {
                console.log("-".repeat(this._size * 4 - 1));
            }
        }
        console.log();
    }
}

class Game {
    private readonly board: Board;
    private readonly players: Player[];
    private currentPlayerIndex: number;
    private _status: GameStatus;
    private readonly winningStrategies: WinningStrategy[];
    private readonly observers: GameObserver[];

    constructor(player1: Player, player2: Player, boardSize: number) {
        this.board = new Board(boardSize);
        this.players = [player1, player2];
        this.currentPlayerIndex = 0;
        this._status = GameStatus.IN_PROGRESS;
        this.winningStrategies = this.initializeStrategies();
        this.observers = [];
    }

    private initializeStrategies(): WinningStrategy[] {
        return [
            new RowWinningStrategy(),
            new ColumnWinningStrategy(),
            new DiagonalWinningStrategy(),
        ];
    }

    makeMove(row: number, col: number): void {
        // Check if game is already over
        if (this._status !== GameStatus.IN_PROGRESS) {
            throw new InvalidMoveError("Game is already over!");
        }

        // Validate the move
        if (!this.board.isCellEmpty(row, col)) {
            throw new InvalidMoveError(
                `Cell (${row}, ${col}) is already occupied`
            );
        }

        // Place the symbol
        const currentPlayer = this.players[this.currentPlayerIndex];
        this.board.placeSymbol(row, col, currentPlayer.symbol);

        // Check for win
        if (this.checkWin(row, col, currentPlayer.symbol)) {
            this._status = currentPlayer.symbol === Symbol.X
                ? GameStatus.WINNER_X
                : GameStatus.WINNER_O;
            this.notifyObservers();
            return;
        }

        // Check for draw
        if (this.board.isFull()) {
            this._status = GameStatus.DRAW;
            this.notifyObservers();
            return;
        }

        // Switch to next player
        this.currentPlayerIndex = (this.currentPlayerIndex + 1) % 2;
    }

    private checkWin(row: number, col: number, symbol: Symbol): boolean {
        for (const strategy of this.winningStrategies) {
            if (strategy.checkWin(this.board, row, col, symbol)) {
                return true;
            }
        }
        return false;
    }

    addObserver(observer: GameObserver): void {
        this.observers.push(observer);
    }

    notifyObservers(): void {
        for (const observer of this.observers) {
            observer.update(this);
        }
    }

    getBoard(): Board { return this.board; }
    getCurrentPlayer(): Player { return this.players[this.currentPlayerIndex]; }
    get status(): GameStatus { return this._status; }

    getWinner(): Player | null {
        if (this._status === GameStatus.WINNER_X) {
            return this.players[0].symbol === Symbol.X ? this.players[0] : this.players[1];
        } else if (this._status === GameStatus.WINNER_O) {
            return this.players[0].symbol === Symbol.O ? this.players[0] : this.players[1];
        }
        return null;
    }

    printBoard(): void {
        this.board.printBoard();
    }
}

class TicTacToeSystem {
    private static instance: TicTacToeSystem | null = null;

    private readonly scoreboard: Scoreboard;
    private currentGame: Game | null;

    private constructor() {
        this.scoreboard = new Scoreboard();
        this.currentGame = null;
    }

    static getInstance(): TicTacToeSystem {
        if (TicTacToeSystem.instance === null) {
            TicTacToeSystem.instance = new TicTacToeSystem();
        }
        return TicTacToeSystem.instance;
    }

    createGame(player1: Player, player2: Player): Game {
        this.currentGame = new Game(player1, player2, 3);
        this.currentGame.addObserver(this.scoreboard);
        console.log(`New game started: ${player1.name} vs ${player2.name}`);
        return this.currentGame;
    }

    makeMove(player: Player, row: number, col: number): void {
        if (this.currentGame === null) {
            throw new Error("No active game. Call createGame first.");
        }
        console.log(`${player.name} plays at (${row}, ${col})`);
        this.currentGame.makeMove(row, col);
        this.currentGame.printBoard();
    }

    getGameStatus(): GameStatus {
        if (this.currentGame === null) {
            throw new Error("No active game.");
        }
        return this.currentGame.status;
    }

    printScoreboard(): void {
        this.scoreboard.printScoreboard();
    }

    // For testing: reset the singleton
    static resetInstance(): void {
        TicTacToeSystem.instance = null;
    }
}

TicTacToeSystem
|---Game
    ├── Board
    ├── Cell
    │ ├── symbol
    ├── Player
    ├── Scoreboard (Observer)
    ├── WinningStrategy (Strategy)
    │ ├── row win
    │ ├── column win
    │ ├── diagonal win
