import React, { useState } from 'react';
import { Palette } from '../icons/Icons';
import { BOARD_THEMES, type BoardThemeId } from '../../theme/boardThemes';

interface ThemePickerProps {
  value: BoardThemeId;
  onChange: (id: BoardThemeId) => void;
}

export const ThemePicker: React.FC<ThemePickerProps> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Board theme"
        aria-expanded={open}
        className="p-2 text-zinc-500 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
      >
        <Palette size={18} />
      </button>
      {open && (
        <>
          <button
            aria-label="Close theme picker"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-full mt-2 z-50 w-56 rounded-xl border border-zinc-700 bg-zinc-800 p-2 shadow-2xl">
            <div className="px-2 pt-1 pb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Board
            </div>
            {BOARD_THEMES.map((theme) => (
              <button
                key={theme.id}
                onClick={() => {
                  onChange(theme.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors ${
                  theme.id === value ? 'bg-zinc-700 text-white' : 'text-zinc-300 hover:bg-zinc-700/60'
                }`}
              >
                <span className="grid grid-cols-2 grid-rows-2 w-7 h-7 rounded overflow-hidden ring-1 ring-black/30">
                  <span style={{ background: theme.light }} />
                  <span style={{ background: theme.dark }} />
                  <span style={{ background: theme.dark }} />
                  <span style={{ background: theme.light }} />
                </span>
                {theme.name}
                {theme.id === value && <span className="ml-auto text-emerald-400 text-xs">✓</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
