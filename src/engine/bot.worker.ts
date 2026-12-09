import { Chess } from 'chess.js';
import { getBestBotMove } from './minimax';
import type { BotRequest, BotResponse } from './botClient';

// Runs the search off the main thread so the board stays responsive.
self.onmessage = (event: MessageEvent<BotRequest>) => {
  const { id, history, difficulty } = event.data;
  // Replay the history (not just the FEN) so repetition draws are seen.
  const game = new Chess();
  for (const san of history) game.move(san);
  const move = getBestBotMove(game, difficulty);
  const response: BotResponse = {
    id,
    move: move ? { from: move.from, to: move.to, promotion: move.promotion } : null,
  };
  self.postMessage(response);
};
