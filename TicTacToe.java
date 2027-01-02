import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

// ---------- Enums ----------

enum Symbol {
    X('X'), O('O'), EMPTY('_');

    private final char displayChar;          // replaces the DISPLAY_CHARS map

    Symbol(char displayChar) { this.displayChar = displayChar; }

    public char getDisplayChar() { return displayChar; }
}

enum GameStatus { IN_PROGRESS, WINNER_X, WINNER_O, DRAW }

// ---------- Exception (was used but never defined in the TS version) ----------

class InvalidMoveException extends RuntimeException {
    public InvalidMoveException(String message) { super(message); }
}

// ---------- Player ----------

class Player {
    private final String name;
    private final Symbol symbol;

    public Player(String name, Symbol symbol) {
        this.name = Objects.requireNonNull(name, "name");
        this.symbol = Objects.requireNonNull(symbol, "symbol");
        if (symbol == Symbol.EMPTY) {
            throw new IllegalArgumentException("Player cannot have EMPTY symbol");
        }
    }

    public String getName() { return name; }
    public Symbol getSymbol() { return symbol; }

    @Override
    public String toString() { return name + " (" + symbol.getDisplayChar() + ")"; }
}

// ---------- Cell ----------

class Cell {
    private Symbol symbol = Symbol.EMPTY;

    public Symbol getSymbol() { return symbol; }
    public void setSymbol(Symbol symbol) { this.symbol = symbol; }
    public boolean isEmpty() { return symbol == Symbol.EMPTY; }
}

// ---------- Observer ----------

interface GameObserver {
    void update(Game game);
}

class Scoreboard implements GameObserver {
    private final Map<String, Integer> scores = new HashMap<>();

    @Override
    public void update(Game game) {
        game.getWinner().ifPresent(winner -> {
            recordWin(winner);
            System.out.println("Scoreboard updated: " + winner.getName() + " wins!");
        });
    }

    public void recordWin(Player player) {
        scores.merge(player.getName(), 1, Integer::sum);
    }

    public int getScore(String playerName) {
        return scores.getOrDefault(playerName, 0);
    }

    public void printScoreboard() {
        System.out.println("\n===== SCOREBOARD =====");
        if (scores.isEmpty()) {
            System.out.println("No games played yet.");
        } else {
            scores.forEach((name, score) -> System.out.println(name + ": " + score + " wins"));
        }
        System.out.println("======================\n");
    }
}

// ---------- Strategy ----------

interface WinningStrategy {
    boolean checkWin(Board board, int row, int col, Symbol symbol);
}

class RowWinningStrategy implements WinningStrategy {
    @Override
    public boolean checkWin(Board board, int row, int col, Symbol symbol) {
        for (int c = 0; c < board.getSize(); c++) {
            if (board.getCell(row, c).getSymbol() != symbol) return false;
        }
        return true;
    }
}

class ColumnWinningStrategy implements WinningStrategy {
    @Override
    public boolean checkWin(Board board, int row, int col, Symbol symbol) {
        for (int r = 0; r < board.getSize(); r++) {
            if (board.getCell(r, col).getSymbol() != symbol) return false;
        }
        return true;
    }
}

class DiagonalWinningStrategy implements WinningStrategy {
    @Override
    public boolean checkWin(Board board, int row, int col, Symbol symbol) {
        int size = board.getSize();

        boolean mainDiagonalWin = true;
        for (int i = 0; i < size; i++) {
            if (board.getCell(i, i).getSymbol() != symbol) {
                mainDiagonalWin = false;
                break;
            }
        }
        if (mainDiagonalWin) return true;

        for (int i = 0; i < size; i++) {
            if (board.getCell(i, size - 1 - i).getSymbol() != symbol) return false;
        }
        return true;
    }
}

// ---------- Board ----------

class Board {
    private final Cell[][] grid;
    private final int size;

    public Board(int size) {
        if (size <= 0) throw new IllegalArgumentException("Board size must be positive");
        this.size = size;
        this.grid = new Cell[size][size];     // Java fills this with nulls, so create each Cell
        for (int i = 0; i < size; i++) {
            for (int j = 0; j < size; j++) {
                grid[i][j] = new Cell();
            }
        }
    }

    public void placeSymbol(int row, int col, Symbol symbol) {
        validatePosition(row, col);
        grid[row][col].setSymbol(symbol);
    }

    public boolean isCellEmpty(int row, int col) {
        validatePosition(row, col);
        return grid[row][col].isEmpty();
    }

    public boolean isFull() {
        for (Cell[] row : grid) {
            for (Cell cell : row) {
                if (cell.isEmpty()) return false;
            }
        }
        return true;
    }

    public Cell getCell(int row, int col) {
        validatePosition(row, col);
        return grid[row][col];
    }

    public int getSize() { return size; }

    private void validatePosition(int row, int col) {
        if (row < 0 || row >= size || col < 0 || col >= size) {
            throw new InvalidMoveException("Position (" + row + ", " + col + ") is out of bounds");
        }
    }

    public void printBoard() {
        StringBuilder sb = new StringBuilder("\n");
        for (int i = 0; i < size; i++) {
            for (int j = 0; j < size; j++) {
                sb.append(' ').append(grid[i][j].getSymbol().getDisplayChar()).append(' ');
                if (j < size - 1) sb.append('|');
            }
            sb.append('\n');
            if (i < size - 1) sb.append("-".repeat(size * 4 - 1)).append('\n');   // Java 11+
        }
        System.out.println(sb);
    }
}

// ---------- Game ----------

class Game {
    private final Board board;
    private final List<Player> players;
    private int currentPlayerIndex = 0;
    private GameStatus status = GameStatus.IN_PROGRESS;
    private final List<WinningStrategy> winningStrategies;
    private final List<GameObserver> observers = new ArrayList<>();

    public Game(Player player1, Player player2, int boardSize) {
        this.board = new Board(boardSize);
        this.players = List.of(player1, player2);   // immutable; also rejects nulls
        this.winningStrategies = List.of(
                new RowWinningStrategy(),
                new ColumnWinningStrategy(),
                new DiagonalWinningStrategy());
    }

    public void makeMove(int row, int col) {
        if (status != GameStatus.IN_PROGRESS) {
            throw new InvalidMoveException("Game is already over!");
        }
        if (!board.isCellEmpty(row, col)) {
            throw new InvalidMoveException("Cell (" + row + ", " + col + ") is already occupied");
        }

        Player currentPlayer = players.get(currentPlayerIndex);
        board.placeSymbol(row, col, currentPlayer.getSymbol());

        if (checkWin(row, col, currentPlayer.getSymbol())) {
            status = currentPlayer.getSymbol() == Symbol.X ? GameStatus.WINNER_X : GameStatus.WINNER_O;
            notifyObservers();
            return;
        }

        if (board.isFull()) {
            status = GameStatus.DRAW;
            notifyObservers();
            return;
        }

        currentPlayerIndex = (currentPlayerIndex + 1) % players.size();
    }

    private boolean checkWin(int row, int col, Symbol symbol) {
        for (WinningStrategy strategy : winningStrategies) {
            if (strategy.checkWin(board, row, col, symbol)) return true;
        }
        return false;
    }

    public void addObserver(GameObserver observer) {
        observers.add(Objects.requireNonNull(observer));
    }

    public void notifyObservers() {
        for (GameObserver observer : observers) observer.update(this);
    }

    public Board getBoard() { return board; }
    public Player getCurrentPlayer() { return players.get(currentPlayerIndex); }
    public GameStatus getStatus() { return status; }

    // Optional instead of null: the caller is forced to handle "no winner"
    public Optional<Player> getWinner() {
        Symbol winning;
        if (status == GameStatus.WINNER_X) winning = Symbol.X;
        else if (status == GameStatus.WINNER_O) winning = Symbol.O;
        else return Optional.empty();

        return players.stream().filter(p -> p.getSymbol() == winning).findFirst();
    }

    public void printBoard() { board.printBoard(); }
}

// ---------- Singleton system ----------

class TicTacToeSystem {
    // volatile + double-checked locking: thread-safe lazy singleton that can still be reset in tests
    private static volatile TicTacToeSystem instance;

    private final Scoreboard scoreboard = new Scoreboard();
    private Game currentGame;

    private TicTacToeSystem() {}

    public static TicTacToeSystem getInstance() {
        TicTacToeSystem local = instance;
        if (local == null) {
            synchronized (TicTacToeSystem.class) {
                local = instance;
                if (local == null) {
                    instance = local = new TicTacToeSystem();
                }
            }
        }
        return local;
    }

    public synchronized Game createGame(Player player1, Player player2) {
        currentGame = new Game(player1, player2, 3);
        currentGame.addObserver(scoreboard);
        System.out.println("New game started: " + player1.getName() + " vs " + player2.getName());
        return currentGame;
    }

    public synchronized void makeMove(Player player, int row, int col) {
        if (currentGame == null) {
            throw new IllegalStateException("No active game. Call createGame first.");
        }
        System.out.println(player.getName() + " plays at (" + row + ", " + col + ")");
        currentGame.makeMove(row, col);
        currentGame.printBoard();
    }

    public synchronized GameStatus getGameStatus() {
        if (currentGame == null) throw new IllegalStateException("No active game.");
        return currentGame.getStatus();
    }

    public void printScoreboard() { scoreboard.printScoreboard(); }

    // For testing: reset the singleton
    static synchronized void resetInstance() {   // static synchronized locks on TicTacToeSystem.class
        instance = null;
    }
}

// ---------- Demo ----------

public class TicTacToe {
    public static void main(String[] args) {
        TicTacToeSystem system = TicTacToeSystem.getInstance();
        Player alice = new Player("Alice", Symbol.X);
        Player bob = new Player("Bob", Symbol.O);

        system.createGame(alice, bob);
        system.makeMove(alice, 0, 0);
        system.makeMove(bob, 1, 1);
        system.makeMove(alice, 0, 1);
        system.makeMove(bob, 2, 2);
        system.makeMove(alice, 0, 2);

        try {
            system.makeMove(bob, 2, 0);
        } catch (InvalidMoveException e) {
            System.out.println("Error: " + e.getMessage());
        }

        System.out.println("Status: " + system.getGameStatus());
        system.printScoreboard();
    }
}
