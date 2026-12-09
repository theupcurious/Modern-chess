import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { getBestBotMove } from './minimax';
import type { BotDifficulty } from '../types';

const RUNS = 8;

const pick = (fen: string, difficulty: BotDifficulty) => {
  const game = new Chess(fen);
  const move = getBestBotMove(game, difficulty);
  expect(game.fen()).toBe(fen); // search must leave the board untouched
  return move?.san;
};

// Hard searches for up to ~700 ms per move.
describe('getBestBotMove', { timeout: 30_000 }, () => {
  // Black to move: Ra1 is mate (back rank).
  const blackMateInOne = '6k1/5ppp/8/8/8/8/r4PPP/6K1 b - - 0 1';
  // White to move: Re8 is mate (back rank).
  const whiteMateInOne = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1';

  it.each([2, 3] as const)('difficulty %i always finds mate in one for Black', (d) => {
    for (let i = 0; i < RUNS; i++) expect(pick(blackMateInOne, d)).toBe('Ra1#');
  });

  it.each([2, 3] as const)('difficulty %i always finds mate in one for White', (d) => {
    for (let i = 0; i < RUNS; i++) expect(pick(whiteMateInOne, d)).toBe('Re8#');
  });

  it('hard avoids a defended capture that loses the queen', () => {
    // Black queen can take the e4 pawn, but the d3 bishop defends it: Qxe4+ Bxe4.
    const fen = 'rnb1kbnr/pppp1ppp/8/4p3/4P2q/3B4/PPPP1PPP/RNBQK1NR b KQkq - 2 3';
    for (let i = 0; i < RUNS; i++) expect(pick(fen, 3)).not.toBe('Qxe4');
  });

  it('hard takes a free queen', () => {
    // White queen on d5 is attacked by the f6 knight; Nxd5 wins the queen for a knight.
    const fen = 'rnbqkb1r/pppp1ppp/5n2/3Qp3/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 0 3';
    for (let i = 0; i < 4; i++) expect(pick(fen, 3)).toMatch(/xd5/);
  });

  it('returns null when there are no legal moves', () => {
    const stalemate = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1';
    expect(pick(stalemate, 3)).toBeUndefined();
  });

  it('easy returns a legal move', () => {
    const game = new Chess();
    const move = getBestBotMove(game, 1);
    expect(game.moves()).toContain(move?.san);
  });
});
