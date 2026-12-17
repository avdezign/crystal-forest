import {
  VIEW_WIDTH,
  VIEW_HEIGHT,
  FIXED_DT,
  MAX_FRAME_DT,
  GAME_STATES,
  PHYSICS,
  PLAYER_SIZE,
  CHARACTERS,
  CHARACTER_LIST,
} from './constants.js';
import { loadProgress, saveProgress, recordLevelCompletion } from './storage.js';
import { AudioEngine } from './audio.js';
import { InputManager } from './input.js';
import { ParticleSystem } from './particles.js';
import { LEVELS, instantiateLevel } from './levels.js';
import {
  createPlayer,
  updateMovingPlatforms,
  updateEnemies,
  updateProjectiles,
  stepPlayerPhysics,
} from './physics.js';
import { Renderer } from './renderer.js';

export function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;
    this.progress = loadProgress();
    this.audio = new AudioEngine(this.progress.muted);
    this.input = new InputManager();
    this.particles = new ParticleSystem();
    this.renderer = new Renderer(canvas);

    this.state = GAME_STATES.TITLE;
    this.selectedCharacter = CHARACTERS[this.progress.character] ? this.progress.character : 'hero';
    this.loopCount = 1;
    this.currentLevelIndex = 0;
    this.levelState = instantiateLevel(LEVELS[0], 1);
    this.player = null;

    this.camera = { x: 0, y: 0 };
    this.worldTime = 0;
    this.levelTimer = 0;
    this.accumulator = 0;
    this.lastFrameTime = 0;
    this.shakeTimer = 0;
    this.shakeMagnitude = 0;
    this.sessionRun = [];

    this._loop = this._loop.bind(this);
    this._onResize = this._onResize.bind(this);
  }

  get loopSpeedMult() {
    return Math.min(1.9, 1 + (this.loopCount - 1) * 0.18);
  }

  get playerSpeedMult() {
    return Math.min(1.32, 1 + (this.loopCount - 1) * 0.08);
  }

  start() {
    this.input.attach();
    this.renderer.resize();
    window.addEventListener('resize', this._onResize);
    this._bindUIEvents();
    this._syncMuteUI();
    this._renderCharacterSelect();
    this._renderTitleStats();
    this._showOverlay(GAME_STATES.TITLE);
    this.lastFrameTime = performance.now();
    requestAnimationFrame(this._loop);
  }

  _onResize() {
    this.renderer.resize();
  }

  _bindUIEvents() {
    const unlockAndFocus = () => {
      this.audio.unlock();
      this.audio.startAmbient();
      this.canvas.focus();
    };

    this.ui.btnStart.addEventListener('click', () => {
      unlockAndFocus();
      this.loopCount = 1;
      this.sessionRun = [];
      this.loadLevel(0);
    });

    this.ui.btnResume.addEventListener('click', () => {
      unlockAndFocus();
      this.setState(GAME_STATES.PLAYING);
    });

    this.ui.btnRestartPause.addEventListener('click', () => {
      unlockAndFocus();
      this.loadLevel(this.currentLevelIndex);
    });

    this.ui.btnTitlePause.addEventListener('click', () => {
      this.returnToTitle();
    });

    this.ui.btnNextLevel.addEventListener('click', () => {
      unlockAndFocus();
      if (this.currentLevelIndex + 1 < LEVELS.length) {
        this.loadLevel(this.currentLevelIndex + 1);
      } else {
        this._showVictory();
      }
    });

    this.ui.btnReplayLevel.addEventListener('click', () => {
      unlockAndFocus();
      this.loadLevel(this.currentLevelIndex);
    });

    this.ui.btnRetryGameOver.addEventListener('click', () => {
      unlockAndFocus();
      this.loadLevel(this.currentLevelIndex);
    });

    this.ui.btnTitleGameOver.addEventListener('click', () => {
      this.returnToTitle();
    });

    this.ui.btnNextLoop.addEventListener('click', () => {
      unlockAndFocus();
      this.loopCount += 1;
      if (this.loopCount > (this.progress.highestLoop || 1)) {
        this.progress.highestLoop = this.loopCount;
        saveProgress(this.progress);
      }
      this.sessionRun = [];
      this.loadLevel(0);
    });

    this.ui.btnPlayAgain.addEventListener('click', () => {
      unlockAndFocus();
      this.loopCount = 1;
      this.sessionRun = [];
      this.loadLevel(0);
    });

    this.ui.btnTitleVictory.addEventListener('click', () => {
      this.returnToTitle();
    });

    this.ui.btnHudPause.addEventListener('click', () => {
      if (this.state === GAME_STATES.PLAYING) {
        this.setState(GAME_STATES.PAUSED);
      } else if (this.state === GAME_STATES.PAUSED) {
        this.setState(GAME_STATES.PLAYING);
        this.canvas.focus();
      }
    });

    this.ui.btnHudMute.addEventListener('click', () => {
      this.toggleMute();
      this.canvas.focus();
    });

    this.ui.btnTitleMute.addEventListener('click', () => {
      this.toggleMute();
    });
  }

  toggleMute() {
    const muted = this.audio.toggleMute();
    this.progress.muted = muted;
    saveProgress(this.progress);
    this._syncMuteUI();
  }

  _syncMuteUI() {
    const icon = this.audio.muted ? '🔇' : '🔊';
    const label = this.audio.muted ? 'Muted' : 'Sound On';
    this.ui.btnHudMute.textContent = icon;
    this.ui.btnHudMute.title = `${label} (M)`;
    this.ui.btnTitleMute.textContent = `${icon} ${label}`;
  }

  returnToTitle() {
    this.levelState = instantiateLevel(LEVELS[0], 1);
    this.player = null;
    this.particles.clear();
    this.audio.setAmbientTheme(0);
    this._renderCharacterSelect();
    this._renderTitleStats();
    this.setState(GAME_STATES.TITLE);
  }

  loadLevel(index) {
    this.currentLevelIndex = index;
    const def = LEVELS[index];
    this.levelState = instantiateLevel(def, this.loopSpeedMult);
    this.player = createPlayer(def.spawn.x, def.spawn.y, this.selectedCharacter);
    this.particles.clear();
    this.levelTimer = 0;
    this.worldTime = 0;
    this.shakeTimer = 0;
    this.camera.x = Math.max(0, Math.min(this.levelState.width - VIEW_WIDTH, this.player.x - VIEW_WIDTH * 0.35));
    this.camera.y = Math.max(0, Math.min(this.levelState.height - VIEW_HEIGHT, this.player.y - VIEW_HEIGHT * 0.55));
    this.audio.setAmbientTheme(this.levelState.theme.audioTheme);
    this.audio.unlock();
    this.audio.startAmbient();
    this.setState(GAME_STATES.PLAYING);
    this._updateHUD();
  }

  setState(nextState) {
    this.state = nextState;
    this._showOverlay(nextState);
  }

  _showOverlay(state) {
    const toggle = (el, visible) => {
      el.classList.toggle('hidden', !visible);
    };
    toggle(this.ui.hud, state === GAME_STATES.PLAYING || state === GAME_STATES.PAUSED);
    toggle(this.ui.screenTitle, state === GAME_STATES.TITLE);
    toggle(this.ui.screenPause, state === GAME_STATES.PAUSED);
    toggle(this.ui.screenComplete, state === GAME_STATES.LEVEL_COMPLETE);
    toggle(this.ui.screenGameOver, state === GAME_STATES.GAME_OVER);
    toggle(this.ui.screenVictory, state === GAME_STATES.VICTORY);
  }

  _renderCharacterSelect() {
    const container = this.ui.charSelectGrid;
    container.innerHTML = '';
    const icons = { hero: '🗡️', wizard: '🪄', orc: '🏏' };
    CHARACTER_LIST.forEach((ch) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `char-card${this.selectedCharacter === ch.id ? ' selected' : ''}`;
      btn.innerHTML = `
        <span class="char-icon">${icons[ch.id] || '⚔️'}</span>
        <div class="char-info">
          <div class="char-name">${ch.name}</div>
          <div class="char-weapon">${ch.weapon} — ${ch.desc}</div>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.selectedCharacter = ch.id;
        this.progress.character = ch.id;
        saveProgress(this.progress);
        this._renderCharacterSelect();
      });
      container.appendChild(btn);
    });
  }

  _renderTitleStats() {
    const container = this.ui.levelSelectGrid;
    container.innerHTML = '';
    const biomeClasses = {
      'Crystal Forest': 'biome-forest',
      'Sky Clouds': 'biome-clouds',
      'Molten Depths': 'biome-underground',
      'Frozen Frontier': 'biome-frozen',
    };

    LEVELS.forEach((lvl, idx) => {
      const rec = this.progress.levels[lvl.id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `level-card ${biomeClasses[lvl.world] || ''}`;
      const statusHtml = rec
        ? `<div class="level-card-stats">✦ ${rec.bestCoins}/${lvl.coins.length} • ★ ${rec.bestGems}/${lvl.gems.length}</div>`
        : `<div class="level-card-stats muted">${lvl.world}</div>`;
      btn.innerHTML = `
        <div class="level-card-num">Lv ${idx + 1}</div>
        <div class="level-card-name">${lvl.title.split('—')[1].trim()}</div>
        ${statusHtml}
      `;
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.startAmbient();
        this.loopCount = 1;
        this.sessionRun = [];
        this.loadLevel(idx);
        this.canvas.focus();
      });
      container.appendChild(btn);
    });
  }

  _triggerShake(magnitude, duration) {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  _getCoinProgress() {
    let collected = 0;
    const coins = this.levelState.coins;
    for (let i = 0; i < coins.length; i++) {
      if (coins[i].collected) collected++;
    }
    return { collected, total: coins.length };
  }

  _getGemProgress() {
    let collected = 0;
    const gems = this.levelState.gems;
    for (let i = 0; i < gems.length; i++) {
      if (gems[i].collected) collected++;
    }
    return { collected, total: gems.length };
  }

  _updateHUD() {
    if (!this.player) return;
    const coinProg = this._getCoinProgress();
    const gemProg = this._getGemProgress();
    const charDef = CHARACTERS[this.player.characterId] || CHARACTERS.hero;

    let heartsStr = '';
    for (let i = 0; i < PLAYER_SIZE.MAX_HEARTS; i++) {
      heartsStr += i < this.player.hearts ? '<span class="heart full">♥</span>' : '<span class="heart empty">♥</span>';
    }
    this.ui.hudHearts.innerHTML = heartsStr;
    this.ui.hudLevel.textContent = `${this.levelState.title} • ${charDef.name}`;
    this.ui.hudCoins.textContent = `${coinProg.collected} / ${coinProg.total}`;
    this.ui.hudGems.textContent = `${gemProg.collected} / ${gemProg.total}`;
    this.ui.hudTimer.textContent = formatTime(this.levelTimer);

    if (this.loopCount > 1) {
      this.ui.hudLoop.classList.remove('hidden');
      this.ui.hudLoop.textContent = `LOOP ${this.loopCount} • ${this.loopSpeedMult.toFixed(2)}×`;
    } else {
      this.ui.hudLoop.classList.add('hidden');
    }
  }

  _handleGlobalKeys() {
    if (this.input.mutePressed) {
      this.toggleMute();
    }

    if (this.state === GAME_STATES.PLAYING) {
      if (this.input.pausePressed) {
        this.setState(GAME_STATES.PAUSED);
      } else if (this.input.restartPressed) {
        this.loadLevel(this.currentLevelIndex);
      }
    } else if (this.state === GAME_STATES.PAUSED) {
      if (this.input.pausePressed) {
        this.setState(GAME_STATES.PLAYING);
      } else if (this.input.restartPressed) {
        this.loadLevel(this.currentLevelIndex);
      }
    } else if (this.state === GAME_STATES.GAME_OVER) {
      if (this.input.restartPressed || this.input.confirmPressed) {
        this.loadLevel(this.currentLevelIndex);
      }
    } else if (this.state === GAME_STATES.LEVEL_COMPLETE) {
      if (this.input.confirmPressed) {
        if (this.currentLevelIndex + 1 < LEVELS.length) {
          this.loadLevel(this.currentLevelIndex + 1);
        } else {
          this._showVictory();
        }
      } else if (this.input.restartPressed) {
        this.loadLevel(this.currentLevelIndex);
      }
    }
  }

  _stepFixed(dt) {
    this.worldTime += dt;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakeMagnitude = 0;
    }

    if (this.state === GAME_STATES.TITLE) {
      const maxCam = Math.max(0, this.levelState.width - VIEW_WIDTH);
      this.camera.x = (0.5 - 0.5 * Math.cos(this.worldTime * 0.12)) * maxCam;
      this.camera.y = Math.max(0, this.levelState.height - VIEW_HEIGHT);
      updateMovingPlatforms(this.levelState.movingPlatforms, this.worldTime);
      updateEnemies(this.levelState.enemies, dt, this.worldTime);
      return;
    }

    if (this.state !== GAME_STATES.PLAYING) {
      this.particles.update(dt);
      return;
    }

    this.levelTimer += dt;
    updateMovingPlatforms(this.levelState.movingPlatforms, this.worldTime);
    updateEnemies(this.levelState.enemies, dt, this.worldTime);

    const hooks = {
      onJump: (player) => {
        this.audio.playJump();
        this.particles.spawnDust(player.x + player.w * 0.5, player.y + player.h, 7);
      },
      onLand: (player) => {
        this.audio.playLand();
        this.particles.spawnDust(player.x + player.w * 0.5, player.y + player.h, 8);
      },
      onAttack: (player, charDef) => {
        this.audio.playAttack(charDef.attackType);
        const fxX = player.x + player.w * 0.5 + player.facing * 24;
        const fxY = player.y + player.h * 0.45;
        if (charDef.attackType === 'club') {
          this._triggerShake(4, 0.12);
          this.particles.spawnBurst(fxX, fxY, {
            count: 10,
            colors: ['#ffad4f', '#fff3b0', '#ffffff'],
            minSpeed: 40,
            maxSpeed: 150,
            life: 0.32,
          });
        } else if (charDef.attackType === 'sword') {
          this.particles.spawnBurst(fxX, fxY, {
            count: 8,
            colors: ['#7ef9ff', '#ffffff'],
            shape: 'diamond',
            minSpeed: 50,
            maxSpeed: 140,
            life: 0.25,
          });
        } else {
          this.particles.spawnBurst(fxX, fxY, {
            count: 8,
            colors: ['#c88cff', '#7ef9ff', '#ffffff'],
            shape: 'star',
            minSpeed: 30,
            maxSpeed: 110,
            life: 0.3,
            gravity: 0,
          });
        }
      },
      onProjectilePop: (proj) => {
        this.particles.spawnBurst(proj.x, proj.y, {
          count: 12,
          colors: ['#c88cff', '#7ef9ff', '#ffffff'],
          shape: 'star',
          minSpeed: 50,
          maxSpeed: 160,
          life: 0.38,
          gravity: 40,
        });
      },
      onEnemyDefeatedByAttack: (enemy, attackType) => {
        this.audio.playStomp();
        this._triggerShake(attackType === 'club' ? 6.5 : 4.5, 0.16);
        this.particles.spawnBurst(enemy.x + enemy.w * 0.5, enemy.y + enemy.h * 0.5, {
          count: 18,
          colors: ['#ff9f43', '#7ef9ff', '#ffffff'],
          shape: 'star',
          minSpeed: 60,
          maxSpeed: 220,
          life: 0.55,
        });
      },
      onCoinCollect: (coin) => {
        this.audio.playCoin();
        this.particles.spawnBurst(coin.x, coin.y, {
          count: 12,
          colors: ['#7ef9ff', '#ffffff', '#b8ffff'],
          shape: 'diamond',
          minSpeed: 50,
          maxSpeed: 170,
          life: 0.48,
        });
      },
      onGemCollect: (gem) => {
        this.audio.playGem();
        this._triggerShake(4, 0.16);
        this.particles.spawnBurst(gem.x, gem.y, {
          count: 26,
          colors: [gem.color, '#ffffff', '#fff29c'],
          shape: 'star',
          minSpeed: 70,
          maxSpeed: 240,
          minSize: 4,
          maxSize: 8,
          life: 0.78,
        });
        this.particles.spawnFloatingText(gem.x, gem.y - 22, `★ ${gem.name}!`, gem.color);
      },
      onSecretReveal: (sec) => {
        this.audio.playSecretReveal();
        this.particles.spawnBurst(sec.x + sec.w * 0.5, sec.y + sec.h * 0.5, {
          count: 14,
          colors: ['#b5ffce', '#fff4a3', '#ffffff'],
          shape: 'star',
          minSpeed: 30,
          maxSpeed: 110,
          life: 0.65,
          gravity: -20,
        });
        this.particles.spawnFloatingText(sec.x + sec.w * 0.5, sec.y - 8, 'SECRET ALCOVE!', '#b5ffce');
      },
      onCheckpoint: (cp) => {
        this.audio.playCheckpoint();
        this.particles.spawnBurst(cp.x + 12, cp.y - 38, {
          count: 20,
          colors: ['#ffe680', '#ff9b42', '#ffffff'],
          shape: 'star',
          minSpeed: 50,
          maxSpeed: 180,
          life: 0.65,
        });
        this.particles.spawnFloatingText(cp.x, cp.y - 62, 'CHECKPOINT!', '#ffe680');
      },
      onEnemyStomp: (enemy) => {
        this.audio.playStomp();
        this._triggerShake(5.5, 0.16);
        this.particles.spawnBurst(enemy.x + enemy.w * 0.5, enemy.y + enemy.h * 0.5, {
          count: 16,
          colors: ['#ff8ba7', '#fff2b2', '#ffffff'],
          minSpeed: 60,
          maxSpeed: 200,
          life: 0.52,
        });
      },
      onPlayerDamage: (player, shouldRespawn) => {
        this.audio.playHurt();
        this._triggerShake(8, 0.24);
        player.hearts = Math.max(0, player.hearts - 1);
        this.particles.spawnBurst(player.x + player.w * 0.5, player.y + player.h * 0.5, {
          count: 16,
          colors: ['#ff5e7e', '#ffc2d1', '#ffffff'],
          minSpeed: 60,
          maxSpeed: 210,
          life: 0.5,
        });

        if (player.hearts <= 0) {
          this.setState(GAME_STATES.GAME_OVER);
          return;
        }
        if (shouldRespawn) {
          this._respawnPlayer(player);
        }
      },
      onHazardRespawn: (player) => {
        this._respawnPlayer(player);
      },
      onPortalReached: (portal) => {
        this._completeLevel(portal);
      },
    };

    stepPlayerPhysics(this.player, this.levelState, this.input, dt, hooks, this.playerSpeedMult);
    updateProjectiles(this.levelState, dt, hooks);
    this.particles.update(dt);

    const targetX = this.player.x + this.player.w * 0.5 + this.player.facing * 65 - VIEW_WIDTH * 0.5;
    const targetY = this.player.y + this.player.h * 0.5 - VIEW_HEIGHT * 0.54;
    const clampedX = Math.max(0, Math.min(this.levelState.width - VIEW_WIDTH, targetX));
    const clampedY = Math.max(0, Math.min(this.levelState.height - VIEW_HEIGHT, targetY));
    this.camera.x += (clampedX - this.camera.x) * Math.min(1, dt * 7.5);
    this.camera.y += (clampedY - this.camera.y) * Math.min(1, dt * 6.5);

    this._updateHUD();
  }

  _respawnPlayer(player) {
    player.x = player.spawnX;
    player.y = player.spawnY;
    player.vx = 0;
    player.vy = 0;
    player.grounded = false;
    player.ridingPlatform = null;
    player.invulnTimer = PHYSICS.INVULN_DURATION;
    this.particles.spawnBurst(player.x + player.w * 0.5, player.y + player.h * 0.5, {
      count: 14,
      colors: ['#7ef9ff', '#ffffff'],
      shape: 'star',
      minSpeed: 40,
      maxSpeed: 130,
      life: 0.45,
    });
  }

  _completeLevel(portal) {
    this.audio.playPortal();
    this.particles.spawnBurst(portal.x, portal.y - 42, {
      count: 32,
      colors: [this.levelState.theme.portalPrimary, this.levelState.theme.portalSecondary, '#ffffff'],
      shape: 'star',
      minSpeed: 70,
      maxSpeed: 260,
      life: 0.85,
    });

    const coinProg = this._getCoinProgress();
    const gemProg = this._getGemProgress();
    const stats = {
      levelId: this.levelState.id,
      title: this.levelState.title,
      coins: coinProg.collected,
      totalCoins: coinProg.total,
      gems: gemProg.collected,
      totalGems: gemProg.total,
      time: this.levelTimer,
    };

    const existingIdx = this.sessionRun.findIndex((s) => s.levelId === stats.levelId);
    if (existingIdx >= 0) this.sessionRun[existingIdx] = stats;
    else this.sessionRun.push(stats);

    const saved = recordLevelCompletion(this.progress, this.levelState.id, stats);

    this.ui.completeTitle.textContent = `${this.levelState.title} Cleared!`;
    this.ui.completeCoins.textContent = `${stats.coins} / ${stats.totalCoins}`;
    this.ui.completeGems.textContent = `${stats.gems} / ${stats.totalGems}`;
    this.ui.completeTime.textContent = formatTime(stats.time);
    this.ui.completeBestBadge.classList.toggle('hidden', !saved.isNewBest);
    this.ui.btnNextLevel.textContent =
      this.currentLevelIndex + 1 < LEVELS.length ? 'Next Level →' : `Complete Loop ${this.loopCount} ★`;

    this.setState(GAME_STATES.LEVEL_COMPLETE);
  }

  _showVictory() {
    let totalCoins = 0;
    let maxCoins = 0;
    let totalGems = 0;
    let maxGems = 0;
    let totalTime = 0;

    // Group breakdown by the 4 worlds so all 12 levels stay clean & readable
    const worldNames = ['Crystal Forest', 'Sky Clouds', 'Molten Depths', 'Frozen Frontier'];
    const rows = worldNames.map((world) => {
      const worldLvls = LEVELS.filter((l) => l.world === world);
      let wCoins = 0;
      let wMaxCoins = 0;
      let wGems = 0;
      let wMaxGems = 0;
      let wTime = 0;

      worldLvls.forEach((lvl) => {
        const run = this.sessionRun.find((s) => s.levelId === lvl.id);
        const rec = this.progress.levels[lvl.id];
        const coins = run ? run.coins : rec ? rec.bestCoins : 0;
        const gems = run ? run.gems : rec ? rec.bestGems : 0;
        const time = run ? run.time : rec ? rec.bestTime : 0;
        wCoins += coins;
        wMaxCoins += lvl.coins.length;
        wGems += gems;
        wMaxGems += lvl.gems.length;
        wTime += time;
      });

      totalCoins += wCoins;
      maxCoins += wMaxCoins;
      totalGems += wGems;
      maxGems += wMaxGems;
      totalTime += wTime;

      return `
        <div class="victory-row">
          <span>${world} (3 Levels)</span>
          <span>✦ ${wCoins}/${wMaxCoins}</span>
          <span>★ ${wGems}/${wMaxGems}</span>
          <span>⏱ ${wTime > 0 ? formatTime(wTime) : '--:--.-'}</span>
        </div>
      `;
    });

    const nextLoop = this.loopCount + 1;
    const nextMult = Math.min(1.9, 1 + (nextLoop - 1) * 0.18).toFixed(2);
    this.ui.victoryHeading.textContent = `Loop ${this.loopCount} Conquered!`;
    this.ui.victoryCoins.textContent = `${totalCoins} / ${maxCoins}`;
    this.ui.victoryGems.textContent = `${totalGems} / ${maxGems}`;
    this.ui.victoryTime.textContent = formatTime(totalTime);
    this.ui.victoryBreakdown.innerHTML = rows.join('');
    this.ui.btnNextLoop.textContent = `Continue to Loop ${nextLoop} (${nextMult}× Faster!) →`;
    this.setState(GAME_STATES.VICTORY);
  }

  _loop(now) {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const clampedDt = Math.min(Math.max(rawDt, 0), MAX_FRAME_DT);

    this._handleGlobalKeys();

    this.accumulator += clampedDt;
    while (this.accumulator >= FIXED_DT) {
      this._stepFixed(FIXED_DT);
      this.accumulator -= FIXED_DT;
      this.input.endFrame();
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0 && this.shakeMagnitude > 0) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeMagnitude;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeMagnitude;
    }

    const coinProgress = this.state === GAME_STATES.TITLE ? null : this._getCoinProgress();
    this.renderer.renderScene(
      this.levelState,
      this.player,
      this.camera,
      this.particles,
      this.worldTime,
      shakeX,
      shakeY,
      coinProgress
    );

    requestAnimationFrame(this._loop);
  }
}
