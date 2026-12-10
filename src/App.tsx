import { useState, useEffect } from 'react';
import { HomeView } from './components/views/HomeView';
import { RulesView } from './components/views/RulesView';
import { OnlineMenu } from './components/views/OnlineMenu';
import { Game } from './components/views/Game';
import { PieceDefs } from './components/pieces/Piece';
import { auth, initAuth, isFirebaseConfigured } from './config/firebase';
import type { ViewState, OnlineConfig, BotConfig } from './types';

function App() {
  const [view, setView] = useState<ViewState>('home');
  const [onlineConfig, setOnlineConfig] = useState<OnlineConfig | null>(null);
  const [botConfig, setBotConfig] = useState<BotConfig>({ difficulty: 1, playerColor: 'w' });

  useEffect(() => {
    // Sign in anonymously up front so the online menu can create or join games.
    if (isFirebaseConfigured && auth) {
      initAuth().catch(console.error);
    }
  }, []);

  const startOnlineGame = (_mode: 'online', config: OnlineConfig) => {
    setOnlineConfig(config);
    setView('game-online');
  };

  const startBotGame = (config: BotConfig) => {
    setBotConfig(config);
    setView('game-bot');
  };

  return (
    <>
      <PieceDefs />
      {view === 'home' && (
        <HomeView
          onPlayBot={startBotGame}
          onPassAndPlay={() => setView('game-pvp')}
          onPlayOnline={() => setView('online-menu')}
          onRules={() => setView('rules')}
          isOnlineEnabled={isFirebaseConfigured}
        />
      )}
      {view === 'online-menu' && (
        <OnlineMenu onBack={() => setView('home')} onStartGame={startOnlineGame} />
      )}
      {view === 'game-pvp' && <Game mode="pvp" onExit={() => setView('home')} />}
      {view === 'game-bot' && (
        <Game
          mode="bot"
          botDifficulty={botConfig.difficulty}
          playerColor={botConfig.playerColor}
          onExit={() => setView('home')}
        />
      )}
      {view === 'game-online' && onlineConfig && (
        <Game mode="online" onlineConfig={onlineConfig} onExit={() => setView('home')} />
      )}
      {view === 'rules' && <RulesView onBack={() => setView('home')} />}
    </>
  );
}

export default App;
