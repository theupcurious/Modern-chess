export type BoardThemeId = 'walnut' | 'slate' | 'tournament' | 'midnight';

export interface BoardTheme {
  id: BoardThemeId;
  name: string;
  light: string;
  dark: string;
  /** Coordinate label colours, drawn on light and dark squares. */
  coordOnLight: string;
  coordOnDark: string;
  /** Translucent overlays, so square colour still shows through. */
  lastMove: string;
  selected: string;
  /** Board frame. */
  frame: string;
}

export const BOARD_THEMES: BoardTheme[] = [
  {
    id: 'walnut',
    name: 'Walnut',
    light: '#ecd6b0',
    dark: '#b0825a',
    coordOnLight: '#a27a52',
    coordOnDark: '#f0dcb9',
    lastMove: 'rgba(240, 200, 60, 0.42)',
    selected: 'rgba(250, 190, 40, 0.58)',
    frame: 'linear-gradient(145deg, #7a4f2e 0%, #5b3920 55%, #452a17 100%)',
  },
  {
    id: 'slate',
    name: 'Slate',
    light: '#dfe3e8',
    dark: '#8a96a6',
    coordOnLight: '#7a8696',
    coordOnDark: '#e6eaef',
    lastMove: 'rgba(120, 190, 255, 0.40)',
    selected: 'rgba(90, 170, 255, 0.55)',
    frame: 'linear-gradient(145deg, #4b5563 0%, #374151 55%, #273040 100%)',
  },
  {
    id: 'tournament',
    name: 'Tournament',
    light: '#eeeed2',
    dark: '#769656',
    coordOnLight: '#6f8f50',
    coordOnDark: '#eeeed2',
    lastMove: 'rgba(250, 245, 80, 0.48)',
    selected: 'rgba(250, 240, 60, 0.62)',
    frame: 'linear-gradient(145deg, #3f5531 0%, #2f4224 55%, #22311a 100%)',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    light: '#a9b4c8',
    dark: '#4f5d78',
    coordOnLight: '#4f5d78',
    coordOnDark: '#b8c2d4',
    lastMove: 'rgba(170, 140, 255, 0.45)',
    selected: 'rgba(180, 150, 255, 0.62)',
    frame: 'linear-gradient(145deg, #2a3246 0%, #1e2536 55%, #151a27 100%)',
  },
];

const STORAGE_KEY = 'modern-chess:board-theme';

export const loadBoardThemeId = (): BoardThemeId => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (BOARD_THEMES.some((t) => t.id === saved)) return saved as BoardThemeId;
  } catch {
    // Storage can be unavailable (private mode); fall back to the default.
  }
  return 'walnut';
};

export const saveBoardThemeId = (id: BoardThemeId) => {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Ignore: the choice just won't persist.
  }
};

export const getBoardTheme = (id: BoardThemeId): BoardTheme =>
  BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0];
