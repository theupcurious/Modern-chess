import type { Color, PieceSymbol, Square } from 'chess.js';

/** A board as returned by chess.js `board()`. */
export type BoardMatrix = ({ square: Square; type: PieceSymbol; color: Color } | null)[][];

/** A piece with an identity that survives moves, so it can be animated. */
export interface PlacedPiece {
  id: string;
  type: PieceSymbol;
  color: Color;
  square: Square;
}

export interface LayoutChange {
  pieces: PlacedPiece[];
  /** Pieces no longer on the board (captured), for a fade-out. */
  removed: PlacedPiece[];
  /** False for large jumps (new game, resync) that should snap instead of slide. */
  animate: boolean;
}

let idCounter = 0;
const newId = (color: Color, type: PieceSymbol) => `${color}${type}-${++idCounter}`;

const piecesOf = (board: BoardMatrix) =>
  board.flat().filter((p): p is NonNullable<typeof p> => p !== null);

export const squareToCoords = (square: Square) => ({
  file: square.charCodeAt(0) - 97,
  rank: Number(square[1]),
});

const distance = (a: Square, b: Square) => {
  const pa = squareToCoords(a);
  const pb = squareToCoords(b);
  return Math.hypot(pa.file - pb.file, pa.rank - pb.rank);
};

export const placePieces = (board: BoardMatrix): PlacedPiece[] =>
  piecesOf(board).map((p) => ({ id: newId(p.color, p.type), type: p.type, color: p.color, square: p.square }));

/**
 * Works out which piece went where between two positions, keeping ids for
 * pieces that moved. Handles normal moves, captures, castling, en passant and
 * promotion (the pawn's id carries over to the new piece).
 */
export const nextLayout = (previous: PlacedPiece[], board: BoardMatrix): LayoutChange => {
  const unmatchedOld = [...previous];
  const targets = piecesOf(board);
  const result: (PlacedPiece | null)[] = targets.map(() => null);
  let moved = 0;
  let created = 0;

  const take = (index: number) => unmatchedOld.splice(index, 1)[0];

  // 1. Pieces that stayed put.
  targets.forEach((t, i) => {
    const idx = unmatchedOld.findIndex((o) => o.square === t.square && o.type === t.type && o.color === t.color);
    if (idx !== -1) result[i] = take(idx);
  });

  // 2. Pieces that moved: nearest unmatched piece of the same kind.
  // 3. Promotions: nearest unmatched pawn of the same colour.
  const matchNearest = (predicate: (o: PlacedPiece, t: (typeof targets)[number]) => boolean) => {
    targets.forEach((t, i) => {
      if (result[i]) return;
      let best = -1;
      unmatchedOld.forEach((o, j) => {
        if (!predicate(o, t)) return;
        if (best === -1 || distance(o.square, t.square) < distance(unmatchedOld[best].square, t.square)) best = j;
      });
      if (best !== -1) {
        const old = take(best);
        result[i] = { ...old, type: t.type, square: t.square };
        moved++;
      }
    });
  };
  matchNearest((o, t) => o.type === t.type && o.color === t.color);
  matchNearest((o, t) => o.type === 'p' && o.color === t.color);

  // 4. Anything left is new.
  const pieces = targets.map((t, i) => {
    if (result[i]) return result[i];
    created++;
    return { id: newId(t.color, t.type), type: t.type, color: t.color, square: t.square };
  });

  // A single move changes at most two pieces' squares (castling).
  const animate = moved <= 2 && created === 0 && unmatchedOld.length <= 1;
  return { pieces, removed: unmatchedOld, animate };
};
