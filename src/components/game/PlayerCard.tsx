import React from 'react';
import { Bot, User } from '../icons/Icons';
import { Piece } from '../pieces/Piece';
import type { PieceColor, PieceType } from '../../types';

interface PlayerCardProps {
  name: string;
  color: PieceColor;
  isBot?: boolean;
  /** Opponent pieces this player has captured. */
  captured: PieceType[];
  /** Material lead in pawns, shown only when positive. */
  lead: number;
  isActive: boolean;
  status?: string;
  className?: string;
}

const ORDER: PieceType[] = ['p', 'n', 'b', 'r', 'q'];

export const PlayerCard: React.FC<PlayerCardProps> = ({
  name,
  color,
  isBot = false,
  captured,
  lead,
  isActive,
  status,
  className = '',
}) => {
  const capturedColor: PieceColor = color === 'w' ? 'b' : 'w';
  const groups = ORDER.map((type) => captured.filter((p) => p === type)).filter((g) => g.length > 0);

  return (
    <div
      className={`flex items-center gap-3 rounded-xl px-3 py-2 border transition-colors duration-300 ${
        isActive ? 'bg-zinc-800 border-emerald-500/40 shadow-[0_0_0_1px_rgba(16,185,129,0.15)]' : 'bg-zinc-900/40 border-transparent'
      } ${className}`}
    >
      <div className="relative shrink-0">
        <div
          className={`w-9 h-9 rounded-full flex items-center justify-center border ${
            color === 'w' ? 'bg-zinc-100 border-white text-zinc-700' : 'bg-zinc-950 border-zinc-700 text-zinc-300'
          }`}
        >
          {isBot ? <Bot size={18} /> : <User size={18} />}
        </div>
        {isActive && (
          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-zinc-800" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-semibold text-zinc-100 truncate">{name}</span>
          {status && (
            <span
              className={`text-[11px] font-medium truncate ${status === 'Check!' ? 'text-red-400' : 'text-emerald-400'}`}
            >
              {status}
            </span>
          )}
        </div>
        <div className="flex h-5 items-center">
          {groups.map((group) => (
            <div key={group[0]} className="flex mr-1.5">
              {group.map((p, i) => (
                <div
                  key={i}
                  className={`w-[18px] h-[18px] ${i > 0 ? '-ml-2.5' : ''}`}
                  // Black pieces need a light rim to read against the dark card.
                  style={capturedColor === 'b' ? { filter: 'drop-shadow(0 0 1px rgba(255,255,255,0.75))' } : undefined}
                >
                  <Piece type={p} color={capturedColor} />
                </div>
              ))}
            </div>
          ))}
          {lead > 0 && <span className="text-xs font-bold text-zinc-400 ml-0.5">+{lead}</span>}
        </div>
      </div>
    </div>
  );
};
