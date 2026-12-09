import type { BotDifficulty, MoveData } from '../types';

export interface BotRequest {
  id: number;
  history: string[];
  difficulty: BotDifficulty;
}

export interface BotResponse {
  id: number;
  move: MoveData | null;
}

/**
 * Talks to the bot Web Worker. Only the latest request's answer is delivered:
 * starting a new request (or cancelling) drops any answer still in flight.
 */
export class BotClient {
  private worker = new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' });
  private nextId = 0;
  private pending: { id: number; resolve: (move: MoveData | null) => void } | null = null;

  constructor() {
    this.worker.onmessage = (event: MessageEvent<BotResponse>) => {
      if (this.pending?.id !== event.data.id) return;
      const { resolve } = this.pending;
      this.pending = null;
      resolve(event.data.move);
    };
  }

  /** Resolves with the bot's move, or never if cancelled or superseded. */
  requestMove(history: string[], difficulty: BotDifficulty): Promise<MoveData | null> {
    const id = ++this.nextId;
    return new Promise((resolve) => {
      this.pending = { id, resolve };
      const request: BotRequest = { id, history, difficulty };
      this.worker.postMessage(request);
    });
  }

  cancel() {
    this.pending = null;
  }

  dispose() {
    this.pending = null;
    this.worker.terminate();
  }
}
