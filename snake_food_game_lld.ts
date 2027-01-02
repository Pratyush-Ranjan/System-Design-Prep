class Pair {
    private row: number;
    private col: number;

    constructor(r: number, c: number) {
        this.row = r;
        this.col = c;
    }

    getRow(): number {
        return this.row;
    }

    getCol(): number {
        return this.col;
    }

    key(): string {
        return `${this.row},${this.col}`;
    }
}

enum GAME_STATUS {
    IN_PROGRESS = "in_progress",
    ENDED = "ended"
}

enum MOVEMENT_TYPE {
    UP = "up",
    DOWN = "down",
    LEFT = "left",
    RIGHT = "right"
}

interface movementStrategy {
    getFinalPosition(row: number, col: number): Pair;
}

class UpMove implements movementStrategy {
    getFinalPosition(row: number, col: number): Pair {
        let r = row - 1;
        return new Pair(r, col);
    }
}

class DownMove implements movementStrategy {
    getFinalPosition(row: number, col: number): Pair {
        let r = row + 1;
        return new Pair(r, col);
    }
}

class LeftMove implements movementStrategy {
    getFinalPosition(row: number, col: number): Pair {
        let c = col - 1;
        return new Pair(row, c);
    }
}

class RightMove implements movementStrategy {
    getFinalPosition(row: number, col: number): Pair {
        let c = col + 1;
        return new Pair(row, c);
    }
}

class movementProcessor {
    private strategy: movementStrategy;

    constructor(strategy: movementStrategy) {
        this.strategy = strategy;
    }

    getPosition(row: number, col: number): Pair {
        return this.strategy.getFinalPosition(row, col);
    }
}

interface GameObserver {
    update(game: Game): void;
}

class Player {
    public name: string;

    constructor(name: string) {
        this.name = name;
    }
}

class Scoreboard implements GameObserver {
    private scores: Map<string, number>;

    constructor() {
        this.scores = new Map();
    }

    capturePlayerScore(player: Player, score: number) {
        let currentScore = this.scores.get(player.name) || 0;
        this.scores.set(player.name, Math.max(currentScore, score));
    }

    update(game: Game): void {
        let player = game.getPlayer();
        let score = game.getScore();
        this.capturePlayerScore(player, score);
    }

    getPlayerMaxScore(player: Player): number {
        return this.scores.get(player.name) || 0;
    }

    printScoreboard(): void {
        console.log("===== SCOREBOARD (best score) =====");
        this.scores.forEach((score, name) => console.log(`${name}: ${score}`));
    }
}

class Food {
    private foodPositions: Set<string>; 

    constructor() {
        this.foodPositions = new Set();
    }
    generateFood(board: Board, snake: Snake): boolean {
        let freeCells: Pair[] = [];
        for (let r = 0; r < board.getHeight(); r++) {
            for (let c = 0; c < board.getWidth(); c++) {
                let pos = new Pair(r, c);
                if (!snake.snakeExistAtPosition(pos) && !this.foodExistAtPosition(pos)) {
                    freeCells.push(pos);
                }
            }
        }
        if (freeCells.length === 0) return false;

        let pos = freeCells[Math.floor(Math.random() * freeCells.length)];
        this.foodPositions.add(pos.key());
        return true;
    }

    foodExistAtPosition(pair: Pair): boolean {
        return this.foodPositions.has(pair.key());
    }

    removeFood(pair: Pair, board: Board, snake: Snake) {
        this.foodPositions.delete(pair.key());
        this.generateFood(board, snake);
    }
}

class Snake {
    private positions: Pair[];             
    private snakePositions: Set<string>;

    constructor() {
        this.snakePositions = new Set();
        this.positions = [new Pair(0, 0)];
        this.snakePositions.add(new Pair(0, 0).key());
    }

    snakeMovement(row: number, col: number) {
        let p = new Pair(row, col);
        this.positions.unshift(p);
        this.snakePositions.add(p.key());
    }

    snakeExistAtPosition(pair: Pair): boolean {
        return this.snakePositions.has(pair.key());
    }

    getCurrentPosition(): Pair {
        return this.positions[0];
    }

    getTail(): Pair {
        return this.positions[this.positions.length - 1];
    }

    getLength(): number {
        return this.positions.length;
    }

    removeLastPosition() {
        let tail = this.positions.pop();
        if (tail) {
            this.snakePositions.delete(tail.key());
        }
    }
}

class Board {
    private width: number;
    private height: number;

    constructor(w: number, h: number) {
        if (w <= 0 || h <= 0) throw new Error("Board width and height must be positive");
        this.width = w;
        this.height = h;
    }

    getWidth(): number {
        return this.width;
    }

    getHeight(): number {
        return this.height;
    }
}

class Game {
    private static readonly strategyMap: Record<MOVEMENT_TYPE, movementStrategy> = {
        [MOVEMENT_TYPE.UP]: new UpMove(),
        [MOVEMENT_TYPE.DOWN]: new DownMove(),
        [MOVEMENT_TYPE.LEFT]: new LeftMove(),
        [MOVEMENT_TYPE.RIGHT]: new RightMove(),
    };

    private board: Board;
    private player: Player;
    private score: number;
    private snake: Snake;
    private food: Food;
    private observers: GameObserver[];
    private status: GAME_STATUS;

    constructor(player: Player, width: number, height: number, foodCount: number = 3) {
        this.board = new Board(width, height);
        this.score = 0;
        this.snake = new Snake();
        this.observers = [];
        this.player = player;
        this.food = new Food();
        this.status = GAME_STATUS.IN_PROGRESS;

        for (let i = 0; i < foodCount; i++) {
            this.food.generateFood(this.board, this.snake);
        }
    }

    getPlayer(): Player {
        return this.player;
    }

    getScore(): number {
        return this.score;
    }

    getStatus(): GAME_STATUS {
        return this.status;
    }

    snakeMove(movementType: MOVEMENT_TYPE) {
        if (this.status === GAME_STATUS.ENDED) {
            throw new Error("Game has ended");
        }

        let currPos = this.snake.getCurrentPosition();
        let move = new movementProcessor(Game.strategyMap[movementType]);
        let nextPos = move.getPosition(currPos.getRow(), currPos.getCol());

        let willEat = this.food.foodExistAtPosition(nextPos);

        if (this.checkKill(nextPos, willEat)) return;

        this.snake.snakeMovement(nextPos.getRow(), nextPos.getCol());

        if (willEat) {
            this.score += 1;
            this.food.removeFood(nextPos, this.board, this.snake);
        } else {
            this.snake.removeLastPosition();
        }
    }

    checkKill(nextPos: Pair, willEat: boolean): boolean {
        let r = nextPos.getRow();
        let c = nextPos.getCol();

        let hitsWall = r < 0 || c < 0 || r >= this.board.getHeight() || c >= this.board.getWidth();
        let tail = this.snake.getTail();
        let isTail = nextPos.key() === tail.key() && this.snake.getLength() > 2;
        let hitsBody = this.snake.snakeExistAtPosition(nextPos) && !(isTail && !willEat);

        if (hitsWall || hitsBody) {
            this.status = GAME_STATUS.ENDED;
            this.notifyObservers();
            return true;
        }

        return false;
    }

    notifyObservers() {
        for (const observer of this.observers) {
            observer.update(this);
        }
    }

    addObservers(observer: GameObserver) {
        this.observers.push(observer);
    }

    printBoard(): void {
        let lines: string[] = [];
        for (let r = 0; r < this.board.getHeight(); r++) {
            let row = "";
            for (let c = 0; c < this.board.getWidth(); c++) {
                let p = new Pair(r, c);
                if (p.key() === this.snake.getCurrentPosition().key()) row += " H";
                else if (this.snake.snakeExistAtPosition(p)) row += " S";
                else if (this.food.foodExistAtPosition(p)) row += " *";
                else row += " .";
            }
            lines.push(row);
        }
        console.log(lines.join("\n") + `\nScore: ${this.score}  Status: ${this.status}\n`);
    }
}

function playGame(player: Player, scoreboard: Scoreboard, moves: MOVEMENT_TYPE[]): void {
    let game = new Game(player, 6, 6);
    game.addObservers(scoreboard);

    console.log(`--- ${player.name} starts ---`);
    game.printBoard();

    for (const move of moves) {
        if (game.getStatus() === GAME_STATUS.ENDED) break;
        console.log(`Move: ${move}`);
        game.snakeMove(move);
        game.printBoard();
    }

    if (game.getStatus() === GAME_STATUS.ENDED) {
        console.log(`${player.name}'s game over. Final score: ${game.getScore()}\n`);
    }
}
function main(): void {
    const scoreboard = new Scoreboard();
    const asha = new Player("Asha");
    const ravi = new Player("Ravi");

    const { UP, DOWN, LEFT, RIGHT } = MOVEMENT_TYPE;

    // Asha sweeps the top rows, then runs into the right wall
    playGame(asha, scoreboard, [RIGHT, RIGHT, RIGHT, RIGHT, RIGHT, DOWN, LEFT, LEFT, LEFT, LEFT, LEFT, DOWN, RIGHT, RIGHT, RIGHT, RIGHT, RIGHT, RIGHT]);

    // Ravi goes straight up into the top wall
    playGame(ravi, scoreboard, [DOWN, DOWN, RIGHT, UP, UP, UP]);

    scoreboard.printScoreboard();
}
main();

// The tick: the snake keeps moving in its current direction every tickMillis.
// The player only changes the direction now and then.
class GameEngine {
    private game: Game;
    private direction: MOVEMENT_TYPE = MOVEMENT_TYPE.RIGHT;
    private lastMoved: MOVEMENT_TYPE = MOVEMENT_TYPE.RIGHT;
    private timer: ReturnType<typeof setInterval> | null = null;
    private onEnd: (() => void) | null = null;

    constructor(game: Game) {
        this.game = game;
    }

    getGame(): Game {
        return this.game;
    }

    // Resolves when the game ends
    start(tickMillis: number): Promise<void> {
        return new Promise(resolve => {
            this.onEnd = resolve;
            this.timer = setInterval(() => this.tick(), tickMillis);
        });
    }

    // Called by the player. A 180° turn would crash into the neck, so it is ignored.
    changeDirection(newDirection: MOVEMENT_TYPE): void {
        if (newDirection === OPPOSITE[this.lastMoved] && this.game.getSnakeLength() > 1) return;
        this.direction = newDirection;
    }

    private tick(): void {
        try {
            let d = this.direction;
            this.game.snakeMove(d);
            this.lastMoved = d;
            if (this.game.getStatus() === GAME_STATUS.ENDED) this.stop();
        } catch (e) {
            console.error("Tick failed:", (e as Error).message);
            this.stop();
        }
    }

    stop(): void {
        if (this.timer !== null) clearInterval(this.timer);
        this.timer = null;
        if (this.onEnd) this.onEnd();
        this.onEnd = null;
    }
}

// Simulates a player pressing a key every `everyMs` milliseconds.
function pressKeys(engine: GameEngine, keys: MOVEMENT_TYPE[], everyMs: number): void {
    keys.forEach((key, i) => setTimeout(() => engine.changeDirection(key), (i + 1) * everyMs));
}

Game
├── Board
├── Snake
│ ├── positions (deque)
│ └── snakePositions (Set)
├── Food
│ └── foodPositions (Set)
├── Player
├── Scoreboard (Observer)
├── MovementStrategy
│ ├── UpMove
│ ├── DownMove
│ ├── LeftMove
│ └── RightMove
└── movementProcessor
└── Pair
