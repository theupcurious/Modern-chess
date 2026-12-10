import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { nextLayout, placePieces, type PlacedPiece } from './pieceLayout';

const idAt = (pieces: PlacedPiece[], square: string) => pieces.find((p) => p.square === square)?.id;

const step = (game: Chess, pieces: PlacedPiece[], move: string) => {
  game.move(move);
  return nextLayout(pieces, game.board());
};

describe('nextLayout', () => {
  it('keeps the id of a moved piece and animates', () => {
    const game = new Chess();
    const start = placePieces(game.board());
    const { pieces, removed, animate } = step(game, start, 'e4');
    expect(idAt(pieces, 'e4')).toBe(idAt(start, 'e2'));
    expect(removed).toEqual([]);
    expect(animate).toBe(true);
  });

  it('reports a captured piece as removed', () => {
    const game = new Chess('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2');
    const start = placePieces(game.board());
    const { pieces, removed, animate } = step(game, start, 'exd5');
    expect(idAt(pieces, 'd5')).toBe(idAt(start, 'e4'));
    expect(removed.map((p) => p.id)).toEqual([idAt(start, 'd5')]);
    expect(animate).toBe(true);
  });

  it('moves both king and rook when castling', () => {
    const game = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    const start = placePieces(game.board());
    const { pieces, animate } = step(game, start, 'O-O');
    expect(idAt(pieces, 'g1')).toBe(idAt(start, 'e1'));
    expect(idAt(pieces, 'f1')).toBe(idAt(start, 'h1'));
    expect(animate).toBe(true);
  });

  it('removes the pawn taken en passant', () => {
    const game = new Chess('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2');
    const start = placePieces(game.board());
    const { pieces, removed } = step(game, start, 'exd6');
    expect(idAt(pieces, 'd6')).toBe(idAt(start, 'e5'));
    expect(removed.map((p) => p.id)).toEqual([idAt(start, 'd5')]);
  });

  it('carries the pawn id into a promoted piece', () => {
    const game = new Chess('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    const start = placePieces(game.board());
    const { pieces, animate } = step(game, start, 'a8=Q+');
    const queen = pieces.find((p) => p.square === 'a8');
    expect(queen?.type).toBe('q');
    expect(queen?.id).toBe(idAt(start, 'a7'));
    expect(animate).toBe(true);
  });

  it('snaps instead of sliding when the whole position resets', () => {
    const game = new Chess();
    let pieces = placePieces(game.board());
    for (const m of ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Bxc6']) pieces = step(game, pieces, m).pieces;
    const reset = nextLayout(pieces, new Chess().board());
    expect(reset.animate).toBe(false);
  });
});
