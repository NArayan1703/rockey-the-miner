import React, { useEffect, useState, useRef } from 'react';
import Phaser from 'phaser';
import GameScene from './game/GameScene';
import { sfx } from './game/SoundEffects';

type GameState = 'menu' | 'playing' | 'paused' | 'gameover' | 'victory';

interface LeaderboardEntry {
  username: string;
  score: number;
}

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>('menu');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [lives, setLives] = useState(3);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  
  const [soundMuted, setSoundMuted] = useState(() => {
    const saved = localStorage.getItem('rockey-muted');
    const isMuted = saved === 'true';
    sfx.muted = isMuted;
    return isMuted;
  });

  const [scanlinesActive, setScanlinesActive] = useState(() => {
    const saved = localStorage.getItem('rockey-scanlines');
    return saved !== 'false'; // default to true
  });

  const gameRef = useRef<Phaser.Game | null>(null);

  const toggleMute = () => {
    const nextMuted = !soundMuted;
    sfx.muted = nextMuted;
    setSoundMuted(nextMuted);
    localStorage.setItem('rockey-muted', String(nextMuted));
  };

  const toggleScanlines = () => {
    const nextScan = !scanlinesActive;
    setScanlinesActive(nextScan);
    localStorage.setItem('rockey-scanlines', String(nextScan));
  };

  const fetchLeaderboard = async () => {
    try {
      const response = await fetch('/api/leaderboard');
      if (response.ok) {
        const data = await response.json();
        if (data.status === 'success' && Array.isArray(data.scores)) {
          setLeaderboard(data.scores);
        }
      }
    } catch (e) {
      console.error('Error fetching leaderboard:', e);
    }
  };

  const saveScore = async (finalScore: number) => {
    try {
      await fetch('/api/save-score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score: finalScore })
      });
      void fetchLeaderboard();
    } catch (e) {
      console.error('Error saving score:', e);
    }
  };

  useEffect(() => {
    void fetchLeaderboard();

    // Listen for Phaser Custom Events
    const handlePhaserEvent = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { type, score: finalScore } = customEvent.detail;
      
      if (type === 'GAMEOVER') {
        setGameState('gameover');
        setScore(finalScore);
        void saveScore(finalScore);
        if (gameRef.current) {
          gameRef.current.destroy(true);
          gameRef.current = null;
        }
      } else if (type === 'VICTORY') {
        setGameState('victory');
        setScore(finalScore);
        void saveScore(finalScore);
        if (gameRef.current) {
          gameRef.current.destroy(true);
          gameRef.current = null;
        }
      } else if (type === 'SCORE_UPDATE') {
        setScore(finalScore);
      } else if (type === 'TIME_UPDATE') {
        setTimeLeft(customEvent.detail.timeLeft);
      } else if (type === 'LIVES_UPDATE') {
        setLives(customEvent.detail.lives);
      }
    };
    window.addEventListener('rockey-event', handlePhaserEvent);

    return () => {
      window.removeEventListener('rockey-event', handlePhaserEvent);
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (gameState === 'playing') {
          pauseGame();
        } else if (gameState === 'paused') {
          resumeGame();
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [gameState]);

  const pauseGame = () => {
    if (gameState === 'playing') {
      setGameState('paused');
      const scene = gameRef.current?.scene.getScene('GameScene');
      if (scene) {
        scene.scene.pause();
      }
    }
  };

  const resumeGame = () => {
    if (gameState === 'paused') {
      setGameState('playing');
      const scene = gameRef.current?.scene.getScene('GameScene');
      if (scene) {
        scene.scene.resume();
      }
    }
  };

  const quitGame = () => {
    setGameState('menu');
    if (gameRef.current) {
      gameRef.current.destroy(true);
      gameRef.current = null;
    }
  };

  useEffect(() => {
    if (gameState === 'playing') {
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
      
      gameRef.current = new Phaser.Game({
        type: Phaser.AUTO,
        width: 400,
        height: 400,
        parent: 'game-container',
        pixelArt: true,
        banner: false,
        scale: {
          mode: Phaser.Scale.FIT,
          autoCenter: Phaser.Scale.CENTER_BOTH
        },
        physics: {
          default: 'arcade',
          arcade: { gravity: { y: 0, x: 0 }, debug: false } // Custom gravity engine used
        },
        scene: [GameScene]
      });
    }
  }, [gameState]);

  const startGame = () => {
    setGameState('playing');
    setScore(0);
    setTimeLeft(60);
    setLives(3);
  };

  const simulateKey = (key: string, type: 'keydown' | 'keyup') => {
    let code = '';
    let keyCode = 0;
    if (key === 'a') { code = 'KeyA'; keyCode = 65; }
    else if (key === 'd') { code = 'KeyD'; keyCode = 68; }
    else if (key === ' ') { code = 'Space'; keyCode = 32; }
    else if (key.startsWith('Arrow')) { code = key; }

    const event = new KeyboardEvent(type, { key, code, keyCode, bubbles: true, cancelable: true });
    window.dispatchEvent(event);
  };

  return (
    <div className={`app-container ${scanlinesActive ? 'scanlines' : ''}`}>
      <div id="game-container" style={{ display: (gameState === 'playing' || gameState === 'paused') ? 'flex' : 'none' }}>
        {(gameState === 'playing' || gameState === 'paused') && (
          <>
            <div className="game-hud">
              <div className="hud-item score-hud">
                <span className="hud-label">SCORE</span>
                <span className="hud-value">{score}</span>
              </div>
              <div className="hud-item timer-hud">
                <span className="hud-label">TIME</span>
                <span className={`hud-value ${timeLeft <= 10 ? 'timer-low' : 'timer-highlight'}`}>
                  {timeLeft}s
                </span>
              </div>
              <div className="hud-item lives-hud">
                <span className="hud-label">LIVES</span>
                <span className="hud-value">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <span key={i} className={`heart ${i < lives ? 'filled' : 'empty'}`}>
                      ❤️
                    </span>
                  ))}
                </span>
              </div>
              <button className="hud-pause-btn" onClick={pauseGame} title="Pause Game">
                ⏸
              </button>
            </div>
            <div className="mobile-controls">
              <div className="control-cluster left-cluster">
                <div className="d-pad">
                  <div 
                    className="d-pad-btn d-pad-up"
                    onTouchStart={() => simulateKey('ArrowUp', 'keydown')}
                    onTouchEnd={() => simulateKey('ArrowUp', 'keyup')}
                    onMouseDown={() => simulateKey('ArrowUp', 'keydown')}
                    onMouseUp={() => simulateKey('ArrowUp', 'keyup')}
                  >↑</div>
                  <div 
                    className="d-pad-btn d-pad-left"
                    onTouchStart={() => simulateKey('a', 'keydown')}
                    onTouchEnd={() => simulateKey('a', 'keyup')}
                    onMouseDown={() => simulateKey('a', 'keydown')}
                    onMouseUp={() => simulateKey('a', 'keyup')}
                  >←</div>
                  <div 
                    className="d-pad-btn d-pad-right"
                    onTouchStart={() => simulateKey('d', 'keydown')}
                    onTouchEnd={() => simulateKey('d', 'keyup')}
                    onMouseDown={() => simulateKey('d', 'keydown')}
                    onMouseUp={() => simulateKey('d', 'keyup')}
                  >→</div>
                  <div 
                    className="d-pad-btn d-pad-down"
                    onTouchStart={() => simulateKey('ArrowDown', 'keydown')}
                    onTouchEnd={() => simulateKey('ArrowDown', 'keyup')}
                    onMouseDown={() => simulateKey('ArrowDown', 'keydown')}
                    onMouseUp={() => simulateKey('ArrowDown', 'keyup')}
                  >↓</div>
                </div>
              </div>
              
              <div className="control-cluster right-cluster">
                <div 
                  className="action-btn"
                  onTouchStart={() => simulateKey(' ', 'keydown')}
                  onTouchEnd={() => simulateKey(' ', 'keyup')}
                  onMouseDown={() => simulateKey(' ', 'keydown')}
                  onMouseUp={() => simulateKey(' ', 'keyup')}
                >JMP</div>
              </div>
            </div>
          </>
        )}
      </div>

      {gameState !== 'playing' && (
        <div className="menu-overlay animate-fade-in">
          {/* Main Card */}
          {/* Start Main Menu */}
          {gameState === 'menu' && !isLeaderboardOpen && !isSettingsOpen && !isRulesOpen && (
            <div className="menu-card main-menu-card animate-pop">
              <div className="logo-container">
                <h1 className="title logo-text">Rockey the Miner</h1>
              </div>

              <div className="character-avatar-container">
                <img 
                  src="assets/player.png" 
                  className="menu-character bobbing" 
                  alt="Rockey" 
                />
              </div>

              <div className="menu-buttons">
                <button className="btn btn-primary btn-play pulse" onClick={startGame}>
                  START GAME
                </button>
                <button className="btn btn-secondary" onClick={() => setIsLeaderboardOpen(true)}>
                  LEADERBOARD
                </button>
                <button className="btn btn-secondary" onClick={() => setIsSettingsOpen(true)}>
                  SETTINGS
                </button>
              </div>

              <div className="bottom-menu-actions">
                <button className="circle-btn help-btn" onClick={() => setIsRulesOpen(true)}>
                  ?
                </button>
              </div>
            </div>
          )}

          {/* Pause Menu */}
          {gameState === 'paused' && !isLeaderboardOpen && !isSettingsOpen && !isRulesOpen && (
            <div className="menu-card pause-menu-card animate-pop">
              <h2 className="panel-title">PAUSED</h2>
              
              <div className="menu-buttons">
                <button className="btn btn-primary btn-play pulse" onClick={resumeGame}>
                  RESUME
                </button>
                <button className="btn btn-secondary" onClick={() => setIsSettingsOpen(true)}>
                  SETTINGS
                </button>
                <button className="btn btn-neutral" onClick={quitGame}>
                  MAIN MENU
                </button>
              </div>
            </div>
          )}

          {/* Game Over / Victory Menu */}
          {(gameState === 'gameover' || gameState === 'victory') && !isLeaderboardOpen && !isSettingsOpen && !isRulesOpen && (
            <div className="menu-card game-end-card animate-pop">
              {gameState === 'gameover' && (
                <div className="game-result-banner gameover-banner">
                  <h2 className="game-status-text text-red">GAME OVER!</h2>
                  <p className="final-score-text">Score: <span className="accent-color">{score}</span></p>
                </div>
              )}
              {gameState === 'victory' && (
                <div className="game-result-banner victory-banner">
                  <h2 className="game-status-text text-green">TIME'S UP!</h2>
                  <p className="final-score-text">Score: <span className="accent-color">{score}</span></p>
                </div>
              )}

              <div className="menu-buttons">
                <button className="btn btn-primary btn-play pulse" onClick={startGame}>
                  PLAY AGAIN
                </button>
                <button className="btn btn-secondary" onClick={() => setIsLeaderboardOpen(true)}>
                  LEADERBOARD
                </button>
                <button className="btn btn-neutral" onClick={() => setGameState('menu')}>
                  MAIN MENU
                </button>
              </div>
            </div>
          )}

          {/* Leaderboard View */}
          {isLeaderboardOpen && (
            <div className="menu-card leaderboard-card animate-pop">
              <h2 className="panel-title">TOP MINERS</h2>
              
              <div className="leaderboard-list">
                {leaderboard.length === 0 ? (
                  <p className="no-scores">No scores yet today.</p>
                ) : (
                  leaderboard.slice(0, 5).map((entry, idx) => (
                    <div key={idx} className="leaderboard-entry-row">
                      <span className="rank">{idx + 1}.</span>
                      <span className="player-name">{entry.username}</span>
                      <span className="player-score">{entry.score}</span>
                    </div>
                  ))
                )}
              </div>
              
              <button className="btn btn-back" onClick={() => setIsLeaderboardOpen(false)}>
                BACK
              </button>
            </div>
          )}

          {/* Settings View */}
          {isSettingsOpen && (
            <div className="menu-card settings-card animate-pop">
              <h2 className="panel-title">SETTINGS</h2>
              
              <div className="settings-options">
                <div className="setting-row">
                  <span className="setting-label">SOUNDS</span>
                  <button 
                    className={`toggle-btn ${soundMuted ? 'off' : 'on'}`} 
                    onClick={toggleMute}
                  >
                    {soundMuted ? 'MUTED' : 'ENABLED'}
                  </button>
                </div>

                <div className="setting-row">
                  <span className="setting-label">CRT LINES</span>
                  <button 
                    className={`toggle-btn ${scanlinesActive ? 'on' : 'off'}`} 
                    onClick={toggleScanlines}
                  >
                    {scanlinesActive ? 'ENABLED' : 'DISABLED'}
                  </button>
                </div>
              </div>

              <button className="btn btn-back" onClick={() => setIsSettingsOpen(false)}>
                BACK
              </button>
            </div>
          )}

          {/* Rules View */}
          {isRulesOpen && (
            <div className="menu-card rules-card animate-pop">
              <h2 className="panel-title">HOW TO PLAY</h2>
              
              <div className="rules-content">
                <div className="rules-instruction">
                  <div className="keys-row">
                    <span className="control-key">A</span>
                    <span className="control-key">D</span>
                    <span className="rules-or">or</span>
                    <span className="control-key">←</span>
                    <span className="control-key">→</span>
                  </div>
                  <p className="rules-text">Move Rockey left and right</p>
                </div>

                <div className="rules-instruction">
                  <div className="keys-row">
                    <span className="control-key font-wide">SPACE</span>
                    <span className="rules-or">or</span>
                    <span className="control-key font-wide">JMP</span>
                  </div>
                  <p className="rules-text">Jump up to climb or dodge</p>
                </div>

                <div className="rules-instruction highlighted-rule">
                  <span className="rule-objective">MINE DIRT & GEMS</span>
                  <p className="rules-text">Walk into dirt/ores to mine them. Collect rubies for points and +1s/+3s time extensions!</p>
                </div>

                <div className="rules-instruction">
                  <span className="rule-objective">WATCH YOUR HEAD!</span>
                  <p className="rules-text">Digging under stones causes them to fall. Getting hit costs 1 life.</p>
                </div>
              </div>

              <button className="btn btn-back" onClick={() => setIsRulesOpen(false)}>
                BACK
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default App;
