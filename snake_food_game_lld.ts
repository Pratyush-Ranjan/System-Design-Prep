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
        console.log(this.scores);
    }
}

class Food {
    private foodPositions: Map<string, boolean>;

    constructor() {
        this.foodPositions = new Map();
    }

    generateFood(board: Board) {
        let r = Math.floor(Math.random() * board.getHeight());
        let c = Math.floor(Math.random() * board.getWidth());
        let pos = new Pair(r, c);

        if (!this.foodExistAtPosition(pos)) {
            this.foodPositions.set(pos.key(), true);
        } else {
            this.generateFood(board);
        }
    }

    foodExistAtPosition(pair: Pair): boolean {
        return this.foodPositions.get(pair.key()) || false;
    }

    removeFood(pair: Pair, board: Board) {
        this.foodPositions.delete(pair.key());
        this.generateFood(board);
    }
}

class Snake {
    private positions: Pair[];
    private snakePositions: Map<string, boolean>;

    constructor() {
        this.snakePositions = new Map();
        this.positions = [new Pair(0, 0)];
        this.snakePositions.set(new Pair(0, 0).key(), true);
    }

    snakeMovement(row: number, col: number) {
        let p = new Pair(row, col);
        this.positions.push(p);
        this.snakePositions.set(p.key(), true);
    }

    snakeExistAtPosition(pair: Pair): boolean {
        return this.snakePositions.get(pair.key()) || false;
    }

    getCurrentPosition(): Pair {
        return this.positions[this.positions.length - 1];
    }

    removeLastPosition() {
        let p = this.positions.shift();
        if (p) {
            this.snakePositions.delete(p.key());
        }
    }
}

class Board {
    private width: number;
    private height: number;

    constructor(w: number, h: number) {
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
    private board: Board;
    private player: Player;
    private score: number;
    private snake: Snake;
    private food: Food;
    private observers: GameObserver[];
    private status: GAME_STATUS;

    constructor(player: Player, width: number, height: number) {
        this.board = new Board(width, height);
        this.score = 0;
        this.snake = new Snake();
        this.observers = [new Scoreboard()];
        this.player = player;
        this.food = new Food();
        this.status = GAME_STATUS.IN_PROGRESS;

        this.food.generateFood(this.board);
        this.food.generateFood(this.board);
        this.food.generateFood(this.board);
    }

    getPlayer(): Player {
        return this.player;
    }

    getScore(): number {
        return this.score;
    }

    snakeMove(movementType: MOVEMENT_TYPE) {
        let currPos = this.snake.getCurrentPosition();
        let row = currPos.getRow();
        let col = currPos.getCol();

        let move: movementProcessor;

        if (movementType == MOVEMENT_TYPE.UP) {
            move = new movementProcessor(new UpMove());
        } else if (movementType == MOVEMENT_TYPE.DOWN) {
            move = new movementProcessor(new DownMove());
        } else if (movementType == MOVEMENT_TYPE.LEFT) {
            move = new movementProcessor(new LeftMove());
        } else {
            move = new movementProcessor(new RightMove());
        }

        let nextPos = move.getPosition(row, col);

        if (this.checkKill(nextPos)) return;

        this.snake.snakeMovement(nextPos.getRow(), nextPos.getCol());

        if (this.food.foodExistAtPosition(nextPos)) {
            this.score += 1;
            this.food.removeFood(nextPos, this.board);
        } else {
            this.snake.removeLastPosition();
        }
    }

    checkKill(nextPos: Pair): boolean {
        let r = nextPos.getRow();
        let c = nextPos.getCol();

        if (
            r < 0 ||
            c < 0 ||
            r >= this.board.getHeight() ||
            c >= this.board.getWidth() ||
            this.snake.snakeExistAtPosition(nextPos)
        ) {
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
}

Correction:-
1.) Use Set instead of Map
private snakePositions: Map<string, boolean>;
private snakePositions: Set<string>;
this.snakePositions.add(p.key());
this.snakePositions.has(p.key())
2.) Use deque-like behavior for snake body (head at front & tail at end)
snakeMovement(row: number, col: number) {
let p = new Pair(row, col);
this.positions.unshift(p);
this.snakePositions.add(p.key());
}
removeLastPosition(){
let tail = this.positions.pop();
if(tail){
this.snakePositions.delete(tail.key());
}
}
3.) Optimize movement strategy
const strategyMap = {
[MOVEMENT_TYPE.UP]: new UpMove(),
[MOVEMENT_TYPE.DOWN]: new DownMove(),
[MOVEMENT_TYPE.LEFT]: new LeftMove(),
[MOVEMENT_TYPE.RIGHT]: new RightMove(),
};
let move = new movementProcessor(strategyMap[movementType]);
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
