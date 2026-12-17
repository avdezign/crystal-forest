import { Game } from './game.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const ui = {
    hud: document.getElementById('hud'),
    hudHearts: document.getElementById('hud-hearts'),
    hudLevel: document.getElementById('hud-level'),
    hudLoop: document.getElementById('hud-loop'),
    hudCoins: document.getElementById('hud-coins'),
    hudGems: document.getElementById('hud-gems'),
    hudTimer: document.getElementById('hud-timer'),
    btnHudMute: document.getElementById('btn-hud-mute'),
    btnHudPause: document.getElementById('btn-hud-pause'),

    screenTitle: document.getElementById('screen-title'),
    btnStart: document.getElementById('btn-start'),
    btnTitleMute: document.getElementById('btn-title-mute'),
    charSelectGrid: document.getElementById('char-select-grid'),
    levelSelectGrid: document.getElementById('level-select-grid'),

    screenPause: document.getElementById('screen-pause'),
    btnResume: document.getElementById('btn-resume'),
    btnRestartPause: document.getElementById('btn-restart-pause'),
    btnTitlePause: document.getElementById('btn-title-pause'),

    screenComplete: document.getElementById('screen-complete'),
    completeTitle: document.getElementById('complete-title'),
    completeCoins: document.getElementById('complete-coins'),
    completeGems: document.getElementById('complete-gems'),
    completeTime: document.getElementById('complete-time'),
    completeBestBadge: document.getElementById('complete-best-badge'),
    btnNextLevel: document.getElementById('btn-next-level'),
    btnReplayLevel: document.getElementById('btn-replay-level'),

    screenGameOver: document.getElementById('screen-gameover'),
    btnRetryGameOver: document.getElementById('btn-retry-gameover'),
    btnTitleGameOver: document.getElementById('btn-title-gameover'),

    screenVictory: document.getElementById('screen-victory'),
    victoryHeading: document.getElementById('victory-heading'),
    victoryCoins: document.getElementById('victory-coins'),
    victoryGems: document.getElementById('victory-gems'),
    victoryTime: document.getElementById('victory-time'),
    victoryBreakdown: document.getElementById('victory-breakdown'),
    btnNextLoop: document.getElementById('btn-next-loop'),
    btnPlayAgain: document.getElementById('btn-play-again'),
    btnTitleVictory: document.getElementById('btn-title-victory'),
  };

  const game = new Game(canvas, ui);
  game.start();
  canvas.focus();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
