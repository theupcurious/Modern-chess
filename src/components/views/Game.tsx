import React, { useState, useEffect, useEffectEvent, useRef } from 'react';
import { Chess, type Move } from 'chess.js';
import { ChevronLeft, RotateCcw } from '../icons/Icons';
import { Board, type MoveTarget } from '../board/Board';
import { PlayerCard } from '../game/PlayerCard';
import { MoveList } from '../game/MoveList';
import { ThemePicker } from '../game/ThemePicker';
import { getBoardTheme, loadBoardThemeId, saveBoardThemeId } from '../../theme/boardThemes';
import { PromotionModal } from '../modals/PromotionModal';
import { GameOverModal } from '../modals/GameOverModal';
import { ConfirmModal } from '../modals/ConfirmModal';
import { WaitingModal } from '../modals/WaitingModal';
import { playMoveSound } from '../../utils/sound';
import { BotClient } from '../../engine/botClient';
import {
  db,
  APP_ID,
  doc,
  updateDoc,
  onSnapshot,
} from '../../config/firebase';
import type {
  GameMode,
  OnlineConfig,
  BotDifficulty,
  GameResult,
  DrawOffer,
  GameData,
  PromotionPending,
  MoveData,
  PieceColor,
  PieceType,
  SquareName,
} from '../../types';

// Minimum time before the bot's move appears, so instant replies don't feel jarring.
const MIN_BOT_DELAY_MS = 450;

// Kept outside the component: only ever called from event handlers.
const now = () => Date.now();

interface GameProps {
  mode: GameMode;
  onlineConfig?: OnlineConfig;
  botDifficulty?: BotDifficulty;
  /** The human's colour in a bot game. */
  playerColor?: PieceColor;
  onExit: () => void;
}

export const Game: React.FC<GameProps> = ({
  mode,
  onlineConfig,
  botDifficulty = 1,
  playerColor = 'w',
  onExit,
}) => {
  const botColor: PieceColor = playerColor === 'w' ? 'b' : 'w';
  const [game, setGame] = useState(new Chess());
  const [themeId, setThemeId] = useState(loadBoardThemeId);
  const gameRef = useRef(game);
  const [board, setBoard] = useState(game.board());
  const [turn, setTurn] = useState<PieceColor>('w');
  const [selectedSquare, setSelectedSquare] = useState<SquareName | null>(null);
  const [possibleMoves, setPossibleMoves] = useState<Move[]>([]);
  const [lastMove, setLastMove] = useState<MoveData | null>(null);
  const [checkSquare, setCheckSquare] = useState<SquareName | null>(null);
  const [promotionPending, setPromotionPending] = useState<PromotionPending | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'offer-draw' | 'accept-draw' | 'resign' | null>(
    null
  );
  const [drawOffer, setDrawOffer] = useState<DrawOffer | null>(null);
  const [isOnlineWaiting, setIsOnlineWaiting] = useState(
    mode === 'online' && onlineConfig?.playerColor === 'w'
  );

  const unsubscribeRef = useRef<(() => void) | null>(null);
  const resultTimeoutRef = useRef<number | null>(null);
  const drawOfferTimeoutRef = useRef<number | null>(null);
  const resultRef = useRef<GameResult | null>(null);

  const clearResultTimeout = () => {
    if (resultTimeoutRef.current) {
      window.clearTimeout(resultTimeoutRef.current);
      resultTimeoutRef.current = null;
    }
  };

  const clearDrawOfferTimeout = () => {
    if (drawOfferTimeoutRef.current) {
      window.clearTimeout(drawOfferTimeoutRef.current);
      drawOfferTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    resultRef.current = result;
  }, [result]);

  useEffect(() => {
    return () => {
      clearResultTimeout();
      clearDrawOfferTimeout();
      if (unsubscribeRef.current) unsubscribeRef.current();
    };
  }, []);

  const isPlayerTurn = () => {
    if (mode === 'bot' && turn === botColor) return false;
    if (mode === 'online') {
      if (isOnlineWaiting) return false;
      if (turn !== onlineConfig?.playerColor) return false;
    }
    return true;
  };

  const findKing = (gameInst: Chess, color: PieceColor): SquareName | null => {
    const boardState = gameInst.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = boardState[r][c];
        if (piece?.type === 'k' && piece?.color === color) {
          return (String.fromCharCode(97 + c) + (8 - r)) as SquareName;
        }
      }
    }
    return null;
  };

  // `moveData` is the move that just ended the game, if any. Without it the
  // `lastMove` state from the previous render would be written instead.
  const syncResult = async (newGame: Chess, res: GameResult, moveData?: MoveData) => {
    if (mode === 'online' && onlineConfig?.gameId && db) {
      const gameRefDoc = doc(db, 'artifacts', APP_ID, 'public', 'data', 'games', onlineConfig.gameId);
      await updateDoc(gameRefDoc, {
        fen: newGame.fen(),
        turn: newGame.turn(),
        history: newGame.history(),
        status: 'finished',
        result: res,
        drawOffer: null,
        lastMove: moveData ?? lastMove ?? null,
      });
    }
  };

  const endGame = (
    res: GameResult,
    newGame: Chess = game,
    syncOnline = true,
    moveData?: MoveData
  ) => {
    clearResultTimeout();
    setResult(res);
    resultRef.current = res;
    setShowResultModal(false);
    resultTimeoutRef.current = window.setTimeout(() => setShowResultModal(true), 1000);
    if (syncOnline) {
      syncResult(newGame, res, moveData).catch((err) => console.error('Result sync failed', err));
    }
  };

  /** Refreshes board state; returns true if the game just ended. */
  const updateGameState = (newGame: Chess = game, syncOnline = true, moveData?: MoveData) => {
    setBoard(newGame.board());
    setTurn(newGame.turn());
    setCheckSquare(newGame.inCheck() ? findKing(newGame, newGame.turn()) : null);

    if (newGame.isGameOver()) {
      let res: GameResult = {};
      if (newGame.isCheckmate()) {
        res = {
          winner: newGame.turn() === 'w' ? 'b' : 'w',
          reason: `Checkmate by ${newGame.turn() === 'w' ? 'Black' : 'White'}`,
        };
      } else if (newGame.isStalemate()) {
        res = { draw: true, reason: 'Stalemate' };
      } else if (newGame.isThreefoldRepetition()) {
        res = { draw: true, reason: 'Repetition' };
      } else if (newGame.isInsufficientMaterial()) {
        res = { draw: true, reason: 'Insufficient Material' };
      } else if (newGame.isDrawByFiftyMoves()) {
        res = { draw: true, reason: 'Fifty-move rule' };
      } else {
        res = { draw: true, reason: 'Draw' };
      }

      endGame(res, newGame, syncOnline, moveData);
      return true;
    }
    return false;
  };

  // Reads the latest state each time, so the Firestore listener never sees
  // values captured when it was first subscribed.
  const onRemoteSnapshot = useEffectEvent((data: GameData) => {
    if (!onlineConfig) return;
    if (onlineConfig.playerColor === 'w' && data.black && data.status === 'active') {
      setIsOnlineWaiting(false);
    }
    const offer = data.drawOffer ?? null;
    setDrawOffer(offer);
    if (offer && offer.from !== onlineConfig.playerColor && !resultRef.current && !promotionPending) {
      setConfirmAction('accept-draw');
    }
    const remoteFen = data.fen;
    if (remoteFen && remoteFen !== gameRef.current.fen()) {
      const remoteGame = new Chess(remoteFen);
      gameRef.current = remoteGame;
      setGame(remoteGame);
      setLastMove(data.lastMove);
      playMoveSound();
      updateGameState(remoteGame, false);
    }
    if (data.status === 'finished' && data.result && !resultRef.current) {
      endGame(data.result, gameRef.current, false);
    }
  });

  // Online game sync
  const onlineGameId = mode === 'online' ? onlineConfig?.gameId : undefined;
  useEffect(() => {
    if (!onlineGameId || !db) return;
    const gameDocRef = doc(db, 'artifacts', APP_ID, 'public', 'data', 'games', onlineGameId);
    unsubscribeRef.current = onSnapshot(
      gameDocRef,
      (docSnap) => {
        if (docSnap.exists()) onRemoteSnapshot(docSnap.data() as GameData);
      },
      (err) => console.error('Sync error', err)
    );
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, [onlineGameId]);

  const syncMove = async (newGame: Chess, moveData: MoveData) => {
    if (mode === 'online' && onlineConfig?.gameId && db) {
      const gameRef = doc(db, 'artifacts', APP_ID, 'public', 'data', 'games', onlineConfig.gameId);
      await updateDoc(gameRef, {
        fen: newGame.fen(),
        turn: newGame.turn(),
        lastMove: moveData,
        history: newGame.history(),
      });
    }
  };

  // Bot logic: the search runs in a Web Worker so the UI never freezes.
  const botRef = useRef<BotClient | null>(null);
  useEffect(() => {
    if (mode !== 'bot') return;
    const bot = new BotClient();
    botRef.current = bot;
    return () => {
      bot.dispose();
      botRef.current = null;
    };
  }, [mode]);

  const applyBotMove = useEffectEvent((move: MoveData, expectedPly: number) => {
    // Ignore answers for a position that no longer exists (reset, game over).
    if (resultRef.current || game.history().length !== expectedPly) return;
    const played = game.move(move);
    const moveData: MoveData = { from: played.from, to: played.to, promotion: played.promotion };
    setLastMove(moveData);
    playMoveSound();
    updateGameState(game, true, moveData);
  });

  useEffect(() => {
    const bot = botRef.current;
    if (mode !== 'bot' || turn !== botColor || result || promotionPending || !bot) return;
    const history = game.history();
    const startedAt = Date.now();
    let cancelled = false;
    let timer: number | undefined;
    bot.requestMove(history, botDifficulty).then((move) => {
      if (cancelled || !move) return;
      const wait = Math.max(0, MIN_BOT_DELAY_MS - (Date.now() - startedAt));
      timer = window.setTimeout(() => applyBotMove(move, history.length), wait);
    });
    return () => {
      cancelled = true;
      bot.cancel();
      window.clearTimeout(timer);
    };
  }, [turn, result, promotionPending, mode, botDifficulty, botColor, game]);

  const canInteract = () => !result && !promotionPending && isPlayerTurn();
  const isOwnPiece = (square: SquareName) => game.get(square)?.color === turn;

  const clearSelection = () => {
    setSelectedSquare(null);
    setPossibleMoves([]);
  };

  const selectSquare = (square: SquareName) => {
    setSelectedSquare(square);
    setPossibleMoves(game.moves({ square, verbose: true }));
  };

  /** Plays from→to if legal (asking for a promotion piece when needed). */
  const tryMove = (from: SquareName, to: SquareName): boolean => {
    const legal = game.moves({ square: from, verbose: true }).find((m) => m.to === to);
    if (!legal) return false;
    if (legal.promotion) {
      setPromotionPending({ from, to });
      return true;
    }
    game.move({ from, to });
    const moveData: MoveData = { from, to };
    setLastMove(moveData);
    playMoveSound();
    clearSelection();
    // A game-ending move is written once, together with the result.
    if (!updateGameState(game, true, moveData)) syncMove(game, moveData);
    return true;
  };

  const onSquareClick = (square: SquareName) => {
    if (!canInteract()) return;
    if (selectedSquare && tryMove(selectedSquare, square)) return;
    if (isOwnPiece(square) && selectedSquare !== square) {
      selectSquare(square);
      return;
    }
    clearSelection();
  };

  const onDragStart = (square: SquareName) => {
    if (canInteract() && isOwnPiece(square)) selectSquare(square);
  };

  const onDrop = (from: SquareName, to: SquareName) => {
    if (canInteract()) tryMove(from, to);
  };

  const handlePromotion = (pieceType: PieceType) => {
    if (!promotionPending) return;
    game.move({
      from: promotionPending.from,
      to: promotionPending.to,
      promotion: pieceType,
    });
    const moveData: MoveData = {
      from: promotionPending.from,
      to: promotionPending.to,
      promotion: pieceType,
    };
    setLastMove(moveData);
    playMoveSound();
    setPromotionPending(null);
    setSelectedSquare(null);
    setPossibleMoves([]);
    if (!updateGameState(game, true, moveData)) syncMove(game, moveData);
  };

  const resetGame = async () => {
    if (mode === 'online') {
      onExit();
      return;
    }
    const newGame = new Chess();
    gameRef.current = newGame;
    setGame(newGame);
    setBoard(newGame.board());
    setTurn('w');
    clearResultTimeout();
    setResult(null);
    resultRef.current = null;
    setShowResultModal(false);
    setLastMove(null);
    setCheckSquare(null);
    setSelectedSquare(null);
    setPossibleMoves([]);
    setDrawOffer(null);
    setConfirmAction(null);
  };

  const offerDraw = async () => {
    if (mode !== 'online' || !onlineConfig?.playerColor || !db || !onlineConfig.gameId) {
      drawGame();
      return;
    }
    if (drawOffer?.from === onlineConfig.playerColor) return;
    const gameDocRef = doc(
      db,
      'artifacts',
      APP_ID,
      'public',
      'data',
      'games',
      onlineConfig.gameId
    );
    await updateDoc(gameDocRef, {
      drawOffer: { from: onlineConfig.playerColor, createdAt: now() },
    });
  };

  const clearDrawOffer = async () => {
    if (mode === 'online' && onlineConfig?.gameId && db) {
      const gameDocRef = doc(
        db,
        'artifacts',
        APP_ID,
        'public',
        'data',
        'games',
        onlineConfig.gameId
      );
      await updateDoc(gameDocRef, { drawOffer: null });
    }
    setDrawOffer(null);
  };

  const declineDraw = async () => {
    await clearDrawOffer();
  };

  const acceptDraw = async () => {
    endGame({ draw: true, reason: 'Draw by agreement' });
    setDrawOffer(null);
  };

  const resignGame = () => {
    const resigningColor =
      mode === 'online' ? onlineConfig?.playerColor : mode === 'bot' ? playerColor : turn;
    if (!resigningColor) return;
    const winner = resigningColor === 'w' ? 'b' : 'w';
    endGame({ winner, reason: 'Resignation' });
  };

  const drawGame = () => {
    endGame({ draw: true, reason: 'Draw by agreement' });
  };

  // Captured pieces and material balance.
  const startCounts: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const currentCounts: Record<PieceColor, Record<string, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
  };
  board.forEach((row) =>
    row.forEach((p) => {
      if (p && p.type !== 'k') currentCounts[p.color][p.type]++;
    })
  );
  const lost: Record<PieceColor, PieceType[]> = { w: [], b: [] };
  (['w', 'b'] as PieceColor[]).forEach((c) =>
    Object.keys(startCounts).forEach((type) => {
      for (let i = 0; i < startCounts[type] - currentCounts[c][type]; i++) {
        lost[c].push(type as PieceType);
      }
    })
  );
  const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const materialOf = (c: PieceColor) =>
    Object.entries(currentCounts[c]).reduce((sum, [type, n]) => sum + values[type] * n, 0);
  const whiteLead = materialOf('w') - materialOf('b');

  const isFlipped =
    (mode === 'online' && onlineConfig?.playerColor === 'b') || (mode === 'bot' && playerColor === 'b');
  const moveHistory = game.history();

  const difficultyName = botDifficulty === 1 ? 'Easy' : botDifficulty === 2 ? 'Medium' : 'Hard';
  const playerName = (c: PieceColor) => {
    if (mode === 'bot') return c === botColor ? `Bot · ${difficultyName}` : 'You';
    if (mode === 'online') return c === onlineConfig?.playerColor ? 'You' : 'Opponent';
    return c === 'w' ? 'White' : 'Black';
  };
  const playerStatus = (c: PieceColor) => {
    if (result || turn !== c) return undefined;
    if (checkSquare) return 'Check!';
    if (mode === 'bot' && c === botColor) return 'Thinking…';
    if (playerName(c) === 'You') return 'Your move';
    if (mode === 'pvp') return 'To move';
    return undefined;
  };
  const renderPlayer = (c: PieceColor, className: string) => (
    <PlayerCard
      name={playerName(c)}
      color={c}
      isBot={mode === 'bot' && c === botColor}
      captured={lost[c === 'w' ? 'b' : 'w']}
      lead={c === 'w' ? whiteLead : -whiteLead}
      isActive={!result && turn === c}
      status={playerStatus(c)}
      className={className}
    />
  );
  const topColor: PieceColor = isFlipped ? 'w' : 'b';
  const bottomColor: PieceColor = isFlipped ? 'b' : 'w';

  const targets: MoveTarget[] = possibleMoves.map((m) => ({ square: m.to, capture: !!m.captured }));
  const theme = getBoardTheme(themeId);

  const hasOutgoingDrawOffer =
    mode === 'online' && drawOffer?.from === onlineConfig?.playerColor;
  const hasIncomingDrawOffer =
    mode === 'online' && drawOffer?.from && drawOffer?.from !== onlineConfig?.playerColor;

  const expireDrawOffer = useEffectEvent(() => {
    if (confirmAction === 'accept-draw') setConfirmAction(null);
    if (resultRef.current) {
      // The game already ended; the result write cleared the offer.
      setDrawOffer(null);
      return;
    }
    clearDrawOffer().catch((err) => console.error('Clearing draw offer failed', err));
  });

  useEffect(() => {
    clearDrawOfferTimeout();
    if (mode !== 'online' || !drawOffer) return;
    const ttlMs = 60000;
    const expiresAt = drawOffer.createdAt + ttlMs;
    const remaining = Math.max(0, expiresAt - Date.now());
    drawOfferTimeoutRef.current = window.setTimeout(expireDrawOffer, remaining);
  }, [mode, drawOffer]);

  if (isOnlineWaiting && onlineConfig) {
    return <WaitingModal gameId={onlineConfig.gameId} onCancel={onExit} />;
  }

  const drawDisabled =
    !!result || !!promotionPending || isOnlineWaiting || (mode === 'online' && hasOutgoingDrawOffer);
  const resignDisabled = !!result || !!promotionPending || isOnlineWaiting;

  return (
    <div className="relative flex flex-col h-[100dvh] bg-zinc-900 overflow-hidden">
      <header className="shrink-0 border-b border-zinc-800/60">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-3 py-2">
          <button
            onClick={onExit}
            aria-label="Back to menu"
            className="p-2 text-zinc-500 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <ChevronLeft size={22} />
          </button>
          <div className="flex items-center gap-2.5">
            <div
              className={`w-2.5 h-2.5 rounded-full transition-all ${turn === 'w' ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.6)]' : 'bg-zinc-700'}`}
            ></div>
            <span className="font-bold text-sm text-zinc-300 tracking-wide">
              {result ? 'Game Over' : `${turn === 'w' ? 'White' : 'Black'} to move`}
            </span>
            <div
              className={`w-2.5 h-2.5 rounded-full transition-all ${turn === 'b' ? 'bg-zinc-300 shadow-[0_0_8px_rgba(200,200,200,0.4)]' : 'bg-zinc-700'}`}
            ></div>
          </div>
          <div className="flex items-center">
            <ThemePicker
              value={themeId}
              onChange={(id) => {
                setThemeId(id);
                saveBoardThemeId(id);
              }}
            />
            <button
              onClick={resetGame}
              aria-label={mode === 'online' ? 'Leave game' : 'New game'}
              className="p-2 text-zinc-500 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
            >
              <RotateCcw size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* On desktop, cap the width so the board and side panel stay together:
          board ≈ 100dvh − header − padding, plus the gap, panel and padding. */}
      <main className="flex-1 min-h-0 w-full max-w-6xl lg:max-w-[min(72rem,calc(100dvh+290px))] mx-auto flex flex-col justify-center lg:justify-start lg:flex-row lg:gap-6 lg:p-6">
        <section className="board-fit shrink-0 lg:flex-1 lg:min-h-0 flex items-center justify-center px-2 pt-2 sm:px-4 lg:p-0">
          <div className="board-column flex flex-col gap-2">
            {renderPlayer(topColor, 'lg:hidden')}
            <Board
              board={board}
              theme={theme}
              flipped={isFlipped}
              interactive={canInteract()}
              canDrag={(sq) => canInteract() && isOwnPiece(sq)}
              selectedSquare={selectedSquare}
              targets={targets}
              lastMove={lastMove}
              checkSquare={checkSquare}
              onSquareClick={onSquareClick}
              onDragStart={onDragStart}
              onDrop={onDrop}
            />
            {renderPlayer(bottomColor, 'lg:hidden')}
          </div>
        </section>

        <aside className="shrink-0 flex flex-col gap-2 px-2 pb-2 pt-2 sm:px-4 lg:w-80 lg:p-0 lg:pt-0">
          {renderPlayer(topColor, 'hidden lg:flex')}

          {result && !showResultModal && (
            <div className="bg-zinc-800 border border-zinc-700/60 rounded-xl p-2.5 flex items-center justify-between">
              <div className="text-sm font-bold text-white pl-2">
                {result.winner ? `${result.winner === 'w' ? 'White' : 'Black'} wins` : 'Game drawn'}
                {result.reason && <span className="ml-2 text-xs font-medium text-zinc-400">{result.reason}</span>}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowResultModal(true)}
                  className="px-3 py-1.5 text-xs font-bold text-zinc-300 hover:text-white bg-zinc-700 hover:bg-zinc-600 rounded-lg transition-colors"
                >
                  Results
                </button>
                <button
                  onClick={resetGame}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg flex items-center gap-1 transition-colors"
                >
                  <RotateCcw size={14} /> {mode === 'online' ? 'Leave' : 'New Game'}
                </button>
              </div>
            </div>
          )}

          <div className="lg:flex-1 lg:min-h-0 flex flex-col bg-zinc-800/70 border border-zinc-700/60 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-zinc-800">
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Moves</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setConfirmAction(hasIncomingDrawOffer ? 'accept-draw' : 'offer-draw')}
                  disabled={drawDisabled}
                  className="px-3 py-1 text-[11px] font-bold text-zinc-300 bg-zinc-700/80 hover:bg-zinc-600 rounded-lg disabled:opacity-30 transition-colors"
                >
                  {hasOutgoingDrawOffer ? 'Draw Offered' : hasIncomingDrawOffer ? 'Respond to Draw' : 'Offer Draw'}
                </button>
                <button
                  onClick={() => setConfirmAction('resign')}
                  disabled={resignDisabled}
                  className="px-3 py-1 text-[11px] font-bold text-red-300 bg-red-900/30 hover:bg-red-900/50 rounded-lg disabled:opacity-30 transition-colors"
                >
                  Resign
                </button>
              </div>
            </div>
            {(hasOutgoingDrawOffer || hasIncomingDrawOffer) && (
              <div className="px-3 py-2 text-xs font-semibold text-amber-300 bg-amber-500/10 border-t border-amber-500/20">
                {hasOutgoingDrawOffer
                  ? 'Draw offer sent. Expires in 1 minute.'
                  : 'Opponent offered a draw. Respond within 1 minute.'}
              </div>
            )}
            <MoveList history={moveHistory} />
          </div>

          {renderPlayer(bottomColor, 'hidden lg:flex')}
        </aside>
      </main>

      {promotionPending && <PromotionModal color={turn} onPromote={handlePromotion} />}
      {confirmAction === 'offer-draw' && (
        <ConfirmModal
          title="Offer Draw?"
          message={mode === 'online' ? 'Send a draw offer to your opponent.' : 'End the game as a draw.'}
          confirmLabel={mode === 'online' ? 'Send Offer' : 'Accept Draw'}
          onConfirm={() => {
            setConfirmAction(null);
            offerDraw();
          }}
          onCancel={() => setConfirmAction(null)}
        />
      )}
      {confirmAction === 'accept-draw' && (
        <ConfirmModal
          title="Accept Draw?"
          message="Your opponent offered a draw."
          confirmLabel="Accept Draw"
          cancelLabel="Decline"
          onConfirm={() => {
            setConfirmAction(null);
            acceptDraw();
          }}
          onCancel={() => {
            setConfirmAction(null);
            declineDraw();
          }}
        />
      )}
      {confirmAction === 'resign' && (
        <ConfirmModal
          title="Resign Game?"
          message="This will end the game immediately."
          confirmLabel="Resign"
          onConfirm={() => {
            setConfirmAction(null);
            resignGame();
          }}
          onCancel={() => setConfirmAction(null)}
        />
      )}
      {result && showResultModal && (
        <GameOverModal
          result={result}
          onRestart={resetGame}
          onExit={onExit}
          onViewBoard={() => setShowResultModal(false)}
        />
      )}
    </div>
  );
};
