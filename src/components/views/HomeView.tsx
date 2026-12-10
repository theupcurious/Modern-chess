import React, { useState } from 'react';
import { Globe, Users, Bot, BookOpen } from '../icons/Icons';
import { PIECES, Piece } from '../pieces/Piece';
import { DemoBoard } from '../board/DemoBoard';
import { ThemePicker } from '../game/ThemePicker';
import { getBoardTheme, loadBoardThemeId, saveBoardThemeId } from '../../theme/boardThemes';
import type { BotConfig, BotDifficulty, PieceColor } from '../../types';

interface HomeViewProps {
  onPlayBot: (config: BotConfig) => void;
  onPassAndPlay: () => void;
  onPlayOnline: () => void;
  onRules: () => void;
  isOnlineEnabled?: boolean;
}

type ColorChoice = PieceColor | 'random';

const PREFS_KEY = 'modern-chess:bot-prefs';

const loadPrefs = (): { difficulty: BotDifficulty; color: ColorChoice } => {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? 'null');
    if ([1, 2, 3].includes(saved?.difficulty) && ['w', 'b', 'random'].includes(saved?.color)) return saved;
  } catch {
    // Fall through to defaults.
  }
  return { difficulty: 2, color: 'w' };
};

const savePrefs = (prefs: { difficulty: BotDifficulty; color: ColorChoice }) => {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore: preferences just won't persist.
  }
};

interface SegmentedProps<T extends string | number> {
  label: string;
  value: T;
  options: { value: T; label: React.ReactNode; title: string }[];
  onChange: (value: T) => void;
}

const Segmented = <T extends string | number>({ label, value, options, onChange }: SegmentedProps<T>) => (
  <div>
    <div className="mb-1.5 text-xs font-medium text-zinc-400">{label}</div>
    <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-900/70 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={o.value === value}
          aria-label={o.title}
          onClick={() => onChange(o.value)}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-colors ${
            o.value === value ? 'bg-zinc-700 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  </div>
);

const SmallPiece: React.FC<{ color: PieceColor }> = ({ color }) => (
  <span className="w-6 h-6 inline-block">
    <Piece type="k" color={color} />
  </span>
);

export const HomeView: React.FC<HomeViewProps> = ({
  onPlayBot,
  onPassAndPlay,
  onPlayOnline,
  onRules,
  isOnlineEnabled = false,
}) => {
  const [themeId, setThemeId] = useState(loadBoardThemeId);
  const [prefs, setPrefs] = useState(loadPrefs);

  const updatePrefs = (next: Partial<typeof prefs>) => {
    const merged = { ...prefs, ...next };
    setPrefs(merged);
    savePrefs(merged);
  };

  const playBot = () => {
    const playerColor: PieceColor =
      prefs.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : prefs.color;
    onPlayBot({ difficulty: prefs.difficulty, playerColor });
  };

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-zinc-900 via-zinc-900 to-zinc-950 text-zinc-100">
      <div className="mx-auto flex min-h-[100dvh] max-w-5xl flex-col px-5 pb-6 pt-4 lg:px-8">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-600 to-amber-900 flex items-center justify-center shadow-lg shadow-amber-950/40">
              <svg viewBox="0 0 45 45" className="w-7 h-7">
                {PIECES['w']['n']}
              </svg>
            </div>
            <span className="text-lg font-bold tracking-tight">Modern Chess</span>
          </div>
          <ThemePicker
            value={themeId}
            onChange={(id) => {
              setThemeId(id);
              saveBoardThemeId(id);
            }}
          />
        </header>

        <main className="flex flex-1 flex-col items-center justify-center gap-6 py-5 lg:flex-row lg:gap-14">
          <div className="w-full max-w-[360px] lg:max-w-[520px] lg:flex-1" aria-hidden="true">
            <DemoBoard theme={getBoardTheme(themeId)} />
          </div>

          <div className="w-full max-w-[360px] space-y-3">
            <div className="hidden lg:block mb-5">
              <h1 className="text-4xl font-bold tracking-tight">Ready for a game?</h1>
              <p className="mt-2 text-zinc-400">
                Take on the bot, pass the device to a friend, or play someone online.
              </p>
            </div>

            <section className="rounded-2xl border border-zinc-700/60 bg-zinc-800/60 p-4 space-y-3.5">
              <Segmented
                label="Difficulty"
                value={prefs.difficulty}
                onChange={(difficulty) => updatePrefs({ difficulty })}
                options={[
                  { value: 1, label: 'Easy', title: 'Easy' },
                  { value: 2, label: 'Medium', title: 'Medium' },
                  { value: 3, label: 'Hard', title: 'Hard' },
                ]}
              />
              <Segmented
                label="Play as"
                value={prefs.color}
                onChange={(color) => updatePrefs({ color })}
                options={[
                  { value: 'w', label: <><SmallPiece color="w" /> White</>, title: 'White' },
                  {
                    value: 'random',
                    label: (
                      <>
                        <span className="relative w-6 h-6 inline-block">
                          <span className="absolute inset-0 [clip-path:inset(0_50%_0_0)]"><Piece type="k" color="w" /></span>
                          <span className="absolute inset-0 [clip-path:inset(0_0_0_50%)]"><Piece type="k" color="b" /></span>
                        </span>
                        Random
                      </>
                    ),
                    title: 'Random colour',
                  },
                  { value: 'b', label: <><SmallPiece color="b" /> Black</>, title: 'Black' },
                ]}
              />
              <button
                onClick={playBot}
                className="w-full rounded-xl bg-emerald-600 py-3.5 text-lg font-bold text-white shadow-lg shadow-emerald-900/30 transition-all hover:bg-emerald-500 active:scale-[0.98] flex items-center justify-center gap-2.5"
              >
                <Bot size={22} /> Play vs Bot
              </button>
            </section>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={onPassAndPlay}
                className="flex flex-col items-center gap-1 rounded-2xl border border-zinc-700/60 bg-zinc-800/60 py-3 transition-all hover:bg-zinc-800 active:scale-[0.98]"
              >
                <Users size={20} className="text-zinc-300" />
                <span className="text-sm font-semibold">Pass & Play</span>
              </button>
              <button
                onClick={onPlayOnline}
                disabled={!isOnlineEnabled}
                title={isOnlineEnabled ? undefined : 'Online play needs Firebase to be configured'}
                className="flex flex-col items-center gap-1 rounded-2xl border border-zinc-700/60 bg-zinc-800/60 py-3 transition-all enabled:hover:bg-zinc-800 enabled:active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Globe size={20} className="text-zinc-300" />
                <span className="text-sm font-semibold">Play Online</span>
                {!isOnlineEnabled && <span className="text-[10px] text-zinc-500 -mt-0.5">Unavailable</span>}
              </button>
            </div>

            <div className="flex items-center justify-between px-1 pt-1 text-sm">
              <button
                onClick={onRules}
                className="flex items-center gap-1.5 text-zinc-400 transition-colors hover:text-zinc-200"
              >
                <BookOpen size={16} /> How to play
              </button>
              <a
                href="https://theupcurious.com"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-zinc-600 transition-colors hover:text-zinc-400"
              >
                by Upcurious
              </a>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};
