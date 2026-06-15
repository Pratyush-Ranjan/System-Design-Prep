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
    constructor(
        public position: Position,
        public piece?: Piece
    ) {}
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

    grid: Cell[][] = [];

    constructor() {
        for(let i=0;i<8;i++){
            this.grid[i]=[];
            for(let j=0;j<8;j++){
                this.grid[i][j]= new Cell(new Position(i,j));
            }
        }
    }

    getPiece(pos: Position){
        return this.grid[pos.row][pos.col].piece;
    }
}

class MoveValidator {

    validate(
        board: Board,
        move: Move
    ): boolean {

        const piece = board.getPiece(move.from);

        if(!piece)
            return false;

        return piece.canMove(
            board,
            move.from,
            move.to
        );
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
