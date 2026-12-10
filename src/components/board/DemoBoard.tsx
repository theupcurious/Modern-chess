import React, { useEffect, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Board } from './Board';
import type { BoardTheme } from '../../theme/boardThemes';

// Morphy vs. Duke Karl & Count Isouard, Paris 1858 (the "Opera Game").
const OPERA_GAME = [
  'e4', 'e5', 'Nf3', 'd6', 'd4', 'Bg4', 'dxe5', 'Bxf3', 'Qxf3', 'dxe5', 'Bc4', 'Nf6',
  'Qb3', 'Qe7', 'Nc3', 'c6', 'Bg5', 'b5', 'Nxb5', 'cxb5', 'Bxb5+', 'Nbd7', 'O-O-O', 'Rd8',
  'Rxd7', 'Rxd7', 'Rd1', 'Qe6', 'Bxd7+', 'Nxd7', 'Qb8+', 'Nxb8', 'Rd8#',
];

const MOVE_MS = 1100;
const END_PAUSE_MS = 3500;

const noop = () => {};
const never = () => false;

interface DemoBoardProps {
  theme: BoardTheme;
}

/** A non-interactive board that plays through a famous game on a loop. */
export const DemoBoard: React.FC<DemoBoardProps> = ({ theme }) => {
  const [ply, setPly] = useState(0);

  useEffect(() => {
    const atEnd = ply >= OPERA_GAME.length;
    const t = window.setTimeout(() => setPly(atEnd ? 0 : ply + 1), atEnd ? END_PAUSE_MS : MOVE_MS);
    return () => window.clearTimeout(t);
  }, [ply]);

  const position = useMemo(() => {
    const game = new Chess();
    let last: { from: Square; to: Square } | null = null;
    for (const san of OPERA_GAME.slice(0, ply)) {
      const m = game.move(san);
      last = { from: m.from, to: m.to };
    }
    let checkSquare: Square | null = null;
    if (game.inCheck()) {
      const king = game.board().flat().find((p) => p?.type === 'k' && p.color === game.turn());
      checkSquare = king?.square ?? null;
    }
    return { board: game.board(), lastMove: last, checkSquare };
  }, [ply]);

  return (
    <Board
      board={position.board}
      theme={theme}
      flipped={false}
      interactive={false}
      canDrag={never}
      selectedSquare={null}
      targets={[]}
      lastMove={position.lastMove}
      checkSquare={position.checkSquare}
      onSquareClick={noop}
      onDragStart={noop}
      onDrop={noop}
    />
  );
};
