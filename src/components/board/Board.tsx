import React, { useEffect, useRef, useState } from 'react';
import type { Square } from 'chess.js';
import { Piece } from '../pieces/Piece';
import type { BoardTheme } from '../../theme/boardThemes';
import type { MoveData } from '../../types';
import { nextLayout, placePieces, squareToCoords, type BoardMatrix, type PlacedPiece } from './pieceLayout';

export interface MoveTarget {
  square: Square;
  capture: boolean;
}

interface BoardProps {
  board: BoardMatrix;
  theme: BoardTheme;
  flipped: boolean;
  /** Whether the user may select or move pieces right now. */
  interactive: boolean;
  canDrag: (square: Square) => boolean;
  selectedSquare: Square | null;
  targets: MoveTarget[];
  lastMove: MoveData | null;
  checkSquare: Square | null;
  onSquareClick: (square: Square) => void;
  onDragStart: (square: Square) => void;
  onDrop: (from: Square, to: Square) => void;
}

interface DragState {
  id: string;
  from: Square;
  dx: number;
  dy: number;
  over: Square | null;
}

interface Press {
  square: Square;
  x: number;
  y: number;
  piece: PlacedPiece | null;
  dragging: boolean;
}

const CAPTURE_FADE_MS = 220;
const DRAG_THRESHOLD_PX = 5;
const FILES = 'abcdefgh';

const toSquare = (file: number, rank: number) => `${FILES[file]}${rank}` as Square;

export const Board: React.FC<BoardProps> = ({
  board,
  theme,
  flipped,
  interactive,
  canDrag,
  selectedSquare,
  targets,
  lastMove,
  checkSquare,
  onSquareClick,
  onDragStart,
  onDrop,
}) => {
  // Track piece identities across positions so moves slide instead of jump.
  // Updating state during render when the board prop changes is React's
  // recommended way to derive state from props.
  const [layout, setLayout] = useState(() => ({
    board,
    pieces: placePieces(board),
    ghosts: [] as PlacedPiece[],
    animate: false,
  }));
  if (layout.board !== board) {
    const change = nextLayout(layout.pieces, board);
    setLayout({
      board,
      pieces: change.pieces,
      ghosts: change.animate ? change.removed : [],
      animate: change.animate,
    });
  }

  useEffect(() => {
    if (layout.ghosts.length === 0) return;
    const t = window.setTimeout(() => setLayout((l) => ({ ...l, ghosts: [] })), CAPTURE_FADE_MS);
    return () => window.clearTimeout(t);
  }, [layout.ghosts]);

  const boardRef = useRef<HTMLDivElement>(null);
  const pressRef = useRef<Press | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  // Display position (0-7 from the top-left) for a square, given orientation.
  const position = (square: Square) => {
    const { file, rank } = squareToCoords(square);
    const col = flipped ? 7 - file : file;
    const row = flipped ? rank - 1 : 8 - rank;
    return { col, row };
  };

  const squareFromPoint = (clientX: number, clientY: number): Square | null => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return flipped ? toSquare(7 - col, row + 1) : toSquare(col, 8 - row);
  };

  const pieceAt = (square: Square) => layout.pieces.find((p) => p.square === square) ?? null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const square = squareFromPoint(e.clientX, e.clientY);
    if (!square) return;
    const piece = canDrag(square) ? pieceAt(square) : null;
    pressRef.current = { square, x: e.clientX, y: e.clientY, piece, dragging: false };
    if (piece) e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const press = pressRef.current;
    if (!press?.piece) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    if (!press.dragging) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      press.dragging = true;
      onDragStart(press.square);
    }
    setDrag({ id: press.piece.id, from: press.square, dx, dy, over: squareFromPoint(e.clientX, e.clientY) });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const press = pressRef.current;
    pressRef.current = null;
    if (!press) return;
    if (press.dragging) {
      setDrag(null);
      const to = squareFromPoint(e.clientX, e.clientY);
      if (to && to !== press.square) onDrop(press.square, to);
    } else {
      onSquareClick(press.square);
    }
  };

  const handlePointerCancel = () => {
    pressRef.current = null;
    setDrag(null);
  };

  const targetMap = new Map(targets.map((t) => [t.square, t]));

  const squares: React.ReactNode[] = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const file = flipped ? 7 - col : col;
      const rank = flipped ? row + 1 : 8 - row;
      const square = toSquare(file, rank);
      const isLight = (file + rank) % 2 === 0; // a1 (0 + 1) is dark
      const target = targetMap.get(square);
      const isLast = lastMove?.from === square || lastMove?.to === square;

      squares.push(
        <div
          key={square}
          className="relative"
          style={{ background: isLight ? theme.light : theme.dark }}
        >
          {isLast && <div className="absolute inset-0" style={{ background: theme.lastMove }} />}
          {selectedSquare === square && (
            <div className="absolute inset-0" style={{ background: theme.selected }} />
          )}
          {checkSquare === square && <div className="absolute inset-0 square-check" />}
          {drag?.over === square && target && <div className="absolute inset-0 square-drop" />}
          {target && !target.capture && <div className="square-dot" />}
          {target?.capture && <div className="absolute inset-0 square-capture" />}
          {col === 0 && (
            <span
              className="board-coord top-[3%] left-[5%]"
              style={{ color: isLight ? theme.coordOnLight : theme.coordOnDark }}
            >
              {rank}
            </span>
          )}
          {row === 7 && (
            <span
              className="board-coord bottom-[3%] right-[6%]"
              style={{ color: isLight ? theme.coordOnLight : theme.coordOnDark }}
            >
              {FILES[file]}
            </span>
          )}
        </div>
      );
    }
  }

  const renderPiece = (piece: PlacedPiece, ghost = false) => {
    const { col, row } = position(piece.square);
    const isDragged = !ghost && drag?.id === piece.id;
    const dx = isDragged ? drag.dx : 0;
    const dy = isDragged ? drag.dy : 0;
    const classes = ['piece'];
    if (ghost) classes.push('piece-ghost');
    if (!layout.animate) classes.push('is-snap');
    if (isDragged) classes.push('is-dragging');
    else if (!ghost && selectedSquare === piece.square) classes.push('is-selected');
    return (
      <div
        key={ghost ? `ghost-${piece.id}` : piece.id}
        className={classes.join(' ')}
        style={{
          transform: `translate(calc(${col * 100}% + ${dx}px), calc(${row * 100}% + ${dy}px))`,
        }}
      >
        <div className="piece-inner">
          <Piece type={piece.type} color={piece.color} />
        </div>
      </div>
    );
  };

  return (
    <div className="board-size rounded-xl p-[1.6%] shadow-2xl shadow-black/50" style={{ background: theme.frame }}>
      <div
        ref={boardRef}
        className={`relative w-full h-full rounded-[3px] overflow-hidden select-none touch-none ${
          interactive ? 'cursor-pointer' : ''
        } ${drag ? 'cursor-grabbing' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        role="grid"
        aria-label="Chess board"
      >
        <div className="grid grid-cols-8 grid-rows-8 w-full h-full">{squares}</div>
        <div className="absolute inset-0 pointer-events-none">
          {layout.ghosts.map((p) => renderPiece(p, true))}
          {layout.pieces.map((p) => renderPiece(p))}
        </div>
      </div>
    </div>
  );
};
