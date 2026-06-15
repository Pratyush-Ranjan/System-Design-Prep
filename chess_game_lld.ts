enum Color {
    WHITE,
    BLACK
}

enum GameStatus {
    ACTIVE,
    CHECK,
    CHECKMATE,
    STALEMATE
}

class Player {
    constructor(
        public name: string,
        public color: Color
    ){}
}

class Position {
    constructor(
        public row: number,
        public col: number
    ) {}
}

class Cell {
    private piece?: Piece;

    constructor(
        public readonly row: number,
        public readonly col: number
    ) {}

    public getPiece(): Piece | undefined {
        return this.piece;
    }

    public setPiece(piece?: Piece): void {
        this.piece = piece;
    }

    public isEmpty(): boolean {
        return this.piece === undefined;
    }
}

abstract class Piece {
    constructor(
        public color: Color
    ) {}
    abstract canMove(
        board: Board,
        from: Position,
        to: Position
    ): boolean;
}

class King extends Piece {

    canMove(
        board: Board,
        from: Position,
        to: Position
    ): boolean {

        const dx = Math.abs(from.row - to.row);
        const dy = Math.abs(from.col - to.col);

        return dx <= 1 && dy <= 1;
    }

}

class Rook extends Piece {

    canMove(
        board: Board,
        from: Position,
        to: Position
    ): boolean {

        return from.row === to.row ||
               from.col === to.col;
    }

}

class Bishop extends Piece {

    canMove(
        board: Board,
        from: Position,
        to: Position
    ): boolean {

        return Math.abs(from.row - to.row)
            === Math.abs(from.col - to.col);
    }

}

class Queen extends Piece {

    canMove(
        board: Board,
        from: Position,
        to: Position
    ): boolean {

        return (
            from.row === to.row ||
            from.col === to.col ||
            Math.abs(from.row - to.row)
            === Math.abs(from.col - to.col)
        );
    }

}

class Knight extends Piece {

    canMove(
        board: Board,
        from: Position,
        to: Position
    ): boolean {

        const dx =
            Math.abs(from.row - to.row);

        const dy =
            Math.abs(from.col - to.col);

        return (
            (dx === 2 && dy === 1) ||
            (dx === 1 && dy === 2)
        );
    }

}

class Pawn extends Piece {

    canMove(
        board: Board,
        from: Position,
        to: Position
    ): boolean {

        const direction =
            this.color === Color.WHITE
                ? -1
                : 1;

        return to.row === from.row + direction &&
               to.col === from.col;
    }

}

class Move {
    constructor(
        public from: Position,
        public to: Position
    ){}
}

class Board {
    private board: Cell[][] = [];

    constructor() {
        // Initialize 8x8 board
        for (let row = 0; row < 8; row++) {
            this.board[row] = [];

            for (let col = 0; col < 8; col++) {
                this.board[row][col] = new Cell(row, col);
            }
        }

        this.setupPieces();
    }

    private setupPieces(): void {
        // Add pawns
        for (let col = 0; col < 8; col++) {
            this.board[1][col].setPiece(new Pawn(Color.WHITE));
            this.board[6][col].setPiece(new Pawn(Color.BLACK));
        }

        // White pieces
        this.board[0][0].setPiece(new Rook(Color.WHITE));
        this.board[0][1].setPiece(new Knight(Color.WHITE));
        this.board[0][2].setPiece(new Bishop(Color.WHITE));
        this.board[0][3].setPiece(new Queen(Color.WHITE));
        this.board[0][4].setPiece(new King(Color.WHITE));
        this.board[0][5].setPiece(new Bishop(Color.WHITE));
        this.board[0][6].setPiece(new Knight(Color.WHITE));
        this.board[0][7].setPiece(new Rook(Color.WHITE));

        // Black pieces
        this.board[7][0].setPiece(new Rook(Color.BLACK));
        this.board[7][1].setPiece(new Knight(Color.BLACK));
        this.board[7][2].setPiece(new Bishop(Color.BLACK));
        this.board[7][3].setPiece(new Queen(Color.BLACK));
        this.board[7][4].setPiece(new King(Color.BLACK));
        this.board[7][5].setPiece(new Bishop(Color.BLACK));
        this.board[7][6].setPiece(new Knight(Color.BLACK));
        this.board[7][7].setPiece(new Rook(Color.BLACK));
    }

    public getCell(row: number, col: number): Cell {
        return this.board[row][col];
    }

    public movePiece(move: Move): boolean {
        const from = move.start;
        const to = move.end;

        const piece = from.getPiece();

        if (!piece || !piece.canMove(this, from, to)) {
            return false;
        }

        to.setPiece(piece);
        from.setPiece(undefined);

        return true;
    }

    public getPiece(row: number, col: number): Piece | undefined {
        return this.board[row][col].getPiece();
    }

    public setPiece(
        row: number,
        col: number,
        piece?: Piece
    ): void {
        this.board[row][col].setPiece(piece);
    }

    public isCheckmate(color: Color): boolean {
        // TODO: Implement checkmate logic
        return false;
    }
}

class ChessGame {
    private currentPlayer: Player;

    constructor(
        private board: Board,
        private white: Player,
        private black: Player,
        private validator:
            MoveValidator
    ){
        this.currentPlayer = white;
    }

    move(move: Move){
        if(!this.validator.validate(this.board,move)){
            throw Error("Illegal");
        }
        // update board
        this.switchTurn();
    }

    switchTurn(){
        this.currentPlayer = this.currentPlayer === this.white ? this.black : this.white;
    }
}

Chess Game
├── Board
│ ├── Cell (row, col, piece)
├── Position (row, col)
├── Player
├── Piece
│ ├── King
│ ├── Queen
│ ├── Pawn
│ ├── Bishop
│ ├── Knight
│ └── Rook
└── Move


public isCheck(color: Color): boolean {
    let kingCell: Cell | undefined;

    // Find the king
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = this.board[row][col].getPiece();

            if (
                piece instanceof King &&
                piece.color === color
            ) {
                kingCell = this.board[row][col];
                break;
            }
        }

        if (kingCell) break;
    }

    if (!kingCell) {
        throw new Error("King not found");
    }

    // Check if any opponent piece attacks the king
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = this.board[row][col].getPiece();

            if (
                piece &&
                piece.color !== color
            ) {
                if (
                    piece.canMove(
                        this,
                        this.board[row][col],
                        kingCell
                    )
                ) {
                    return true;
                }
            }
        }
    }
    return false;
}

public isCheckmate(color: Color): boolean {

    // If king is not in check, cannot be checkmate
    if (!this.isCheck(color)) {
        return false;
    }

    // Try every move of every piece
    for (let fromRow = 0; fromRow < 8; fromRow++) {
        for (let fromCol = 0; fromCol < 8; fromCol++) {

            const fromCell = this.board[fromRow][fromCol];
            const piece = fromCell.getPiece();

            if (!piece || piece.color !== color) {
                continue;
            }

            // Try moving to every square
            for (let toRow = 0; toRow < 8; toRow++) {
                for (let toCol = 0; toCol < 8; toCol++) {

                    const toCell = this.board[toRow][toCol];

                    if (
                        !piece.canMove(
                            this,
                            fromCell,
                            toCell
                        )
                    ) {
                        continue;
                    }

                    // Save original state
                    const capturedPiece = toCell.getPiece();

                    // Simulate move
                    toCell.setPiece(piece);
                    fromCell.setPiece(undefined);

                    const stillInCheck = this.isCheck(color);

                    // Undo move
                    fromCell.setPiece(piece);
                    toCell.setPiece(capturedPiece);

                    // Found one move that escapes check
                    if (!stillInCheck) {
                        return false;
                    }
                }
            }
        }
    }
    return true;
}
