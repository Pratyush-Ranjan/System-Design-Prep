import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

// ---------- Basic types ----------

// A record gives equals/hashCode for free, so Pair can go straight into a HashSet (no string key() needed).
record Pair(int row, int col) {}

enum GameStatus { IN_PROGRESS, ENDED }

enum MovementType {
    UP, DOWN, LEFT, RIGHT;

    MovementType opposite() {
        switch (this) {
            case UP:   return DOWN;
            case DOWN: return UP;
            case LEFT: return RIGHT;
            default:   return LEFT;
        }
    }
}

// ---------- Strategy ----------

interface MovementStrategy {
    Pair getFinalPosition(int row, int col);
}

class UpMove implements MovementStrategy {
    @Override public Pair getFinalPosition(int row, int col) { return new Pair(row - 1, col); }
}

class DownMove implements MovementStrategy {
    @Override public Pair getFinalPosition(int row, int col) { return new Pair(row + 1, col); }
}

class LeftMove implements MovementStrategy {
    @Override public Pair getFinalPosition(int row, int col) { return new Pair(row, col - 1); }
}

class RightMove implements MovementStrategy {
    @Override public Pair getFinalPosition(int row, int col) { return new Pair(row, col + 1); }
}

class MovementProcessor {
    private final MovementStrategy strategy;

    MovementProcessor(MovementStrategy strategy) { this.strategy = strategy; }

    Pair getPosition(int row, int col) { return strategy.getFinalPosition(row, col); }
}

// ---------- Observer ----------

interface GameObserver {
    void update(Game game);
}

class Player {
    private final String name;

    Player(String name) { this.name = Objects.requireNonNull(name); }

    String getName() { return name; }
}

// Shared by many games that may end at the same time on different threads.
class Scoreboard implements GameObserver {
    private final ConcurrentHashMap<String, Integer> scores = new ConcurrentHashMap<>();

    void capturePlayerScore(Player player, int score) {
        scores.merge(player.getName(), score, Math::max);   // atomic "keep the best score"
    }

    @Override
    public void update(Game game) {
        capturePlayerScore(game.getPlayer(), game.getScore());
    }

    int getPlayerMaxScore(Player player) {
        return scores.getOrDefault(player.getName(), 0);
    }

    void printScoreboard() {
        StringBuilder sb = new StringBuilder("===== SCOREBOARD (best score) =====\n");
        scores.forEach((name, score) -> sb.append(name).append(": ").append(score).append('\n'));
        System.out.print(sb);
    }
}

// ---------- Food / Snake / Board (used only while holding the Game's lock) ----------

class Food {
    private final Set<Pair> foodPositions = new HashSet<>();

    // Picks only from cells with no snake and no food. No recursion, so a full board can't loop forever.
    boolean generateFood(Board board, Snake snake) {
        List<Pair> freeCells = new ArrayList<>();
        for (int r = 0; r < board.getHeight(); r++) {
            for (int c = 0; c < board.getWidth(); c++) {
                Pair pos = new Pair(r, c);
                if (!snake.snakeExistAtPosition(pos) && !foodExistAtPosition(pos)) {
                    freeCells.add(pos);
                }
            }
        }
        if (freeCells.isEmpty()) return false;

        // ThreadLocalRandom: no contention when several game threads generate food at once
        foodPositions.add(freeCells.get(ThreadLocalRandom.current().nextInt(freeCells.size())));
        return true;
    }

    boolean foodExistAtPosition(Pair pair) { return foodPositions.contains(pair); }

    void removeFood(Pair pair, Board board, Snake snake) {
        foodPositions.remove(pair);
        generateFood(board, snake);
    }
}

class Snake {
    private final Deque<Pair> positions = new ArrayDeque<>();   // head first, tail last
    private final Set<Pair> snakePositions = new HashSet<>();   // O(1) "is the snake here?"

    Snake() {
        Pair start = new Pair(0, 0);
        positions.addFirst(start);
        snakePositions.add(start);
    }

    void snakeMovement(Pair next) {
        positions.addFirst(next);
        snakePositions.add(next);
    }

    boolean snakeExistAtPosition(Pair pair) { return snakePositions.contains(pair); }

    Pair getCurrentPosition() { return positions.peekFirst(); }

    Pair getTail() { return positions.peekLast(); }

    int getLength() { return positions.size(); }

    void removeLastPosition() {
        Pair tail = positions.pollLast();
        if (tail != null) snakePositions.remove(tail);
    }
}

class Board {
    private final int width;
    private final int height;

    Board(int width, int height) {
        if (width <= 0 || height <= 0) throw new IllegalArgumentException("Board width and height must be positive");
        this.width = width;
        this.height = height;
    }

    int getWidth() { return width; }
    int getHeight() { return height; }
}

// ---------- Game ----------

// Thread-safe: every read or change of game state happens while holding this object's lock,
// so a ticker thread and other threads (input, UI, scoreboard) can safely share one Game.
class Game {
    private static final Map<MovementType, MovementStrategy> STRATEGY_MAP = new EnumMap<>(Map.of(
            MovementType.UP, new UpMove(),
            MovementType.DOWN, new DownMove(),
            MovementType.LEFT, new LeftMove(),
            MovementType.RIGHT, new RightMove()));

    private final Board board;
    private final Player player;
    private final Snake snake = new Snake();
    private final Food food = new Food();
    private final List<GameObserver> observers = new CopyOnWriteArrayList<>();   // safe to add while notifying
    private int score = 0;
    private GameStatus status = GameStatus.IN_PROGRESS;

    Game(Player player, int width, int height, int foodCount) {
        this.board = new Board(width, height);
        this.player = Objects.requireNonNull(player);
        for (int i = 0; i < foodCount; i++) {
            food.generateFood(board, snake);
        }
    }

    Game(Player player, int width, int height) { this(player, width, height, 3); }

    Player getPlayer() { return player; }

    synchronized int getScore() { return score; }

    synchronized GameStatus getStatus() { return status; }

    synchronized int getSnakeLength() { return snake.getLength(); }

    void snakeMove(MovementType movementType) {
        boolean endedNow;
        synchronized (this) {
            if (status == GameStatus.ENDED) {
                throw new IllegalStateException("Game has ended");
            }

            Pair currPos = snake.getCurrentPosition();
            MovementProcessor move = new MovementProcessor(STRATEGY_MAP.get(movementType));
            Pair nextPos = move.getPosition(currPos.row(), currPos.col());

            boolean willEat = food.foodExistAtPosition(nextPos);
            endedNow = checkKill(nextPos, willEat);

            if (!endedNow) {
                snake.snakeMovement(nextPos);
                if (willEat) {
                    score += 1;
                    food.removeFood(nextPos, board, snake);
                } else {
                    snake.removeLastPosition();
                }
            }
        }
        // Notify outside the lock: observers run code we don't control, and calling it while
        // holding our lock risks deadlocks and blocks other threads for no reason.
        if (endedNow) notifyObservers();
    }

    // Caller must hold the lock.
    private boolean checkKill(Pair nextPos, boolean willEat) {
        int r = nextPos.row();
        int c = nextPos.col();

        boolean hitsWall = r < 0 || c < 0 || r >= board.getHeight() || c >= board.getWidth();

        // The tail moves away this turn unless the snake eats, so moving into the tail's cell is safe.
        // (A length-2 snake reversing onto itself is still a collision.)
        boolean isTail = nextPos.equals(snake.getTail()) && snake.getLength() > 2;
        boolean hitsBody = snake.snakeExistAtPosition(nextPos) && !(isTail && !willEat);

        if (hitsWall || hitsBody) {
            status = GameStatus.ENDED;
            return true;
        }
        return false;
    }

    private void notifyObservers() {
        for (GameObserver observer : observers) observer.update(this);
    }

    void addObservers(GameObserver observer) { observers.add(Objects.requireNonNull(observer)); }

    // Builds the whole board as one string so output from different threads doesn't interleave mid-board.
    synchronized String render() {
        StringBuilder sb = new StringBuilder();
        Pair head = snake.getCurrentPosition();
        for (int r = 0; r < board.getHeight(); r++) {
            for (int c = 0; c < board.getWidth(); c++) {
                Pair p = new Pair(r, c);
                if (p.equals(head)) sb.append(" H");
                else if (snake.snakeExistAtPosition(p)) sb.append(" S");
                else if (food.foodExistAtPosition(p)) sb.append(" *");
                else sb.append(" .");
            }
            sb.append('\n');
        }
        sb.append("Score: ").append(score).append("  Status: ").append(status).append('\n');
        return sb.toString();
    }

    void printBoard() { System.out.println(render()); }
}

// ---------- Real-time engine: the snake keeps moving on a timer ----------

// Two threads touch a running game:
//   - the ticker thread moves the snake every tick in the current direction
//   - an input thread (keyboard, network, ...) changes the direction at any time
class GameEngine {
    private final Game game;
    private final ScheduledExecutorService ticker;
    private final AtomicReference<MovementType> direction = new AtomicReference<>(MovementType.RIGHT);
    private volatile MovementType lastMoved = MovementType.RIGHT;   // written by ticker, read by input thread
    private final CountDownLatch finished = new CountDownLatch(1);

    GameEngine(Game game) {
        this.game = game;
        this.ticker = Executors.newSingleThreadScheduledExecutor(r -> {
            Thread t = new Thread(r, "ticker-" + game.getPlayer().getName());
            t.setDaemon(true);   // don't keep the JVM alive if someone forgets to stop it
            return t;
        });
    }

    void start(long tickMillis) {
        ticker.scheduleAtFixedRate(this::tick, tickMillis, tickMillis, TimeUnit.MILLISECONDS);
    }

    // Called from the input thread. A 180° turn would crash into the neck, so it is ignored.
    void changeDirection(MovementType newDirection) {
        if (newDirection == lastMoved.opposite() && game.getSnakeLength() > 1) return;
        direction.set(newDirection);
    }

    private void tick() {
        // An exception escaping a scheduleAtFixedRate task silently cancels all future ticks,
        // so catch everything and end the game cleanly instead.
        try {
            MovementType d = direction.get();
            game.snakeMove(d);
            lastMoved = d;
            if (game.getStatus() == GameStatus.ENDED) stop();
        } catch (RuntimeException e) {
            System.err.println("Tick failed: " + e.getMessage());
            stop();
        }
    }

    void stop() {
        ticker.shutdown();
        finished.countDown();
    }

    boolean awaitEnd(long timeout, TimeUnit unit) throws InterruptedException {
        return finished.await(timeout, unit);
    }

    Game getGame() { return game; }
}

// ---------- Main ----------

public class SnakeGame {

    // Simulates a player pressing a key every `everyMs` milliseconds (runs on its own input thread).
    private static void pressKeys(GameEngine engine, List<MovementType> keys, long everyMs) {
        try {
            for (MovementType key : keys) {
                Thread.sleep(everyMs);
                engine.changeDirection(key);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();   // keep the interrupt flag so the pool can shut down
        }
    }

    public static void main(String[] args) throws InterruptedException {
        Scoreboard scoreboard = new Scoreboard();
        MovementType UP = MovementType.UP, DOWN = MovementType.DOWN, LEFT = MovementType.LEFT, RIGHT = MovementType.RIGHT;

        GameEngine asha = new GameEngine(new Game(new Player("Asha"), 8, 8));
        GameEngine ravi = new GameEngine(new Game(new Player("Ravi"), 8, 8));
        asha.getGame().addObservers(scoreboard);
        ravi.getGame().addObservers(scoreboard);

        // Each game has its own ticker thread (snake moves every 40 ms) and its own input thread
        // (player presses a key every 100 ms). Both games run at the same time and share one scoreboard.
        ExecutorService inputThreads = Executors.newFixedThreadPool(2);
        try {
            asha.start(40);
            ravi.start(40);

            inputThreads.submit(() -> pressKeys(asha, List.of(DOWN, RIGHT, DOWN, LEFT, DOWN, RIGHT), 100));
            inputThreads.submit(() -> pressKeys(ravi, List.of(DOWN, DOWN, RIGHT, UP, RIGHT, DOWN), 100));

            // After the last key press a snake runs straight into a wall, so both games always end.
            boolean bothEnded = asha.awaitEnd(10, TimeUnit.SECONDS) & ravi.awaitEnd(10, TimeUnit.SECONDS);
            if (!bothEnded) System.out.println("Timed out waiting for the games to end");
        } finally {
            asha.stop();
            ravi.stop();
            inputThreads.shutdownNow();
        }

        for (GameEngine engine : List.of(asha, ravi)) {
            System.out.println("--- " + engine.getGame().getPlayer().getName() + "'s final board ---");
            engine.getGame().printBoard();
        }

        scoreboard.printScoreboard();
    }
}
