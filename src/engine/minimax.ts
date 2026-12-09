import type { Chess, Move } from 'chess.js';
import { evaluateBoard, PIECE_VALUES } from './evaluation';
import type { BotDifficulty } from '../types';

const MATE_SCORE = 100000;
const HARD_TIME_BUDGET_MS = 700;
const HARD_MAX_DEPTH = 5;

class SearchTimeout extends Error {}

interface SearchContext {
  deadline?: number;
  nodes: number;
}

const moveKey = (m: Pick<Move, 'from' | 'to' | 'promotion'>) => `${m.from}${m.to}${m.promotion ?? ''}`;

/** Static evaluation from the point of view of the side to move. */
const evaluateForSideToMove = (game: Chess): number =>
  evaluateBoard(game) * (game.turn() === 'w' ? 1 : -1);

const shuffle = <T>(items: T[]): T[] => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};

/**
 * Captures first (most valuable victim, least valuable attacker), then promotions.
 * Equal-priority moves keep their incoming order, so a prior shuffle still adds variety.
 */
const orderMoves = (moves: Move[], firstKey?: string): Move[] => {
  const priority = (m: Move) => {
    if (firstKey && moveKey(m) === firstKey) return Infinity;
    let p = 0;
    if (m.captured) p += 10 * PIECE_VALUES[m.captured] - PIECE_VALUES[m.piece] / 100;
    if (m.promotion) p += PIECE_VALUES[m.promotion];
    return p;
  };
  return moves
    .map((m) => ({ m, p: priority(m) }))
    .sort((a, b) => b.p - a.p)
    .map(({ m }) => m);
};

const applyMove = (game: Chess, m: Move) => game.move({ from: m.from, to: m.to, promotion: m.promotion });

/** Negamax with alpha-beta. Returns a score from the side to move's point of view. */
const negamax = (
  game: Chess,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  ctx: SearchContext
): number => {
  if (ctx.deadline && (++ctx.nodes & 63) === 0 && Date.now() > ctx.deadline) {
    throw new SearchTimeout();
  }

  const moves = game.moves({ verbose: true });
  if (moves.length === 0) {
    // Prefer faster mates and slower losses.
    return game.inCheck() ? -(MATE_SCORE - ply) : 0;
  }
  if (game.isDraw()) return 0;
  if (depth === 0) return evaluateForSideToMove(game);

  let best = -Infinity;
  for (const m of orderMoves(moves)) {
    applyMove(game, m);
    let score: number;
    try {
      score = -negamax(game, depth - 1, ply + 1, -beta, -alpha, ctx);
    } finally {
      game.undo();
    }
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
};

/** Searches every root move to `depth`. Throws SearchTimeout if the deadline passes. */
const searchRoot = (
  game: Chess,
  rootMoves: Move[],
  depth: number,
  ctx: SearchContext,
  previousBestKey?: string
): { move: Move; score: number } => {
  let bestMove = rootMoves[0];
  let alpha = -Infinity;
  for (const m of orderMoves(rootMoves, previousBestKey)) {
    applyMove(game, m);
    let score: number;
    try {
      score = -negamax(game, depth - 1, 1, -Infinity, -alpha, ctx);
    } finally {
      game.undo();
    }
    if (score > alpha) {
      alpha = score;
      bestMove = m;
    }
  }
  return { move: bestMove, score: alpha };
};

const isMateScore = (score: number) => Math.abs(score) > MATE_SCORE - 1000;

const easyMove = (game: Chess, moves: Move[]): Move => {
  // Greedy: grab the most material available right now, ignoring replies.
  const mover = game.turn();
  let bestMove = moves[0];
  let bestValue = -Infinity;
  for (const m of moves) {
    applyMove(game, m);
    let value = 0;
    for (const row of game.board()) {
      for (const p of row) {
        if (p) value += PIECE_VALUES[p.type] * (p.color === mover ? 1 : -1);
      }
    }
    game.undo();
    if (value > bestValue) {
      bestValue = value;
      bestMove = m;
    }
  }
  return bestMove;
};

/**
 * Picks a move for the side to move. The game is restored to its original
 * position before returning.
 */
export const getBestBotMove = (game: Chess, difficulty: BotDifficulty): Move | null => {
  const moves = shuffle(game.moves({ verbose: true }));
  if (moves.length === 0) return null;

  // Level 1 (Easy): material only, one ply.
  if (difficulty === 1) return easyMove(game, moves);

  // Level 2 (Medium): fixed depth-2 search.
  if (difficulty === 2) return searchRoot(game, moves, 2, { nodes: 0 }).move;

  // Level 3 (Hard): iterative deepening under a time budget. Depth 1 always
  // completes; deeper iterations only count if they finish before the deadline,
  // so a half-searched iteration can never replace a finished one.
  // A forced mate found at a finished depth is final, so stop there.
  let best = searchRoot(game, moves, 1, { nodes: 0 });
  const ctx: SearchContext = { deadline: Date.now() + HARD_TIME_BUDGET_MS, nodes: 0 };
  for (let depth = 2; depth <= HARD_MAX_DEPTH && !isMateScore(best.score); depth++) {
    try {
      best = searchRoot(game, moves, depth, ctx, moveKey(best.move));
    } catch (e) {
      if (e instanceof SearchTimeout) break;
      throw e;
    }
  }
  return best.move;
};
