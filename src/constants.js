export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const TILE_SIZE = 40;
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export const PHYSICS = {
  MOVE_SPEED: 290,
  GROUND_ACCEL: 2600,
  GROUND_DECEL: 2800,
  AIR_ACCEL: 1850,
  AIR_DECEL: 1200,
  GRAVITY: 1520,
  FALL_GRAVITY_MULT: 1.28,
  MAX_FALL_SPEED: 780,
  JUMP_VELOCITY: -610,
  JUMP_CUT_MULT: 0.45,
  STOMP_BOUNCE: -480,
  STOMP_HIGH_BOUNCE: -595,
  COYOTE_TIME: 0.11,
  JUMP_BUFFER_TIME: 0.11,
  INVULN_DURATION: 1.35,
  KNOCKBACK_X: 250,
  KNOCKBACK_Y: -340,
};

export const PLAYER_SIZE = {
  WIDTH: 26,
  HEIGHT: 38,
  MAX_HEARTS: 3,
};

export const CHARACTERS = {
  hero: {
    id: 'hero',
    name: 'Hero',
    weapon: 'Emerald Sword',
    desc: 'Fast, crisp sword slash',
    attackType: 'sword',
    attackCooldown: 0.28,
    attackDuration: 0.18,
    attackRange: 56,
    attackHeight: 38,
    accentColor: '#4ef5d6',
  },
  wizard: {
    id: 'wizard',
    name: 'Wizard',
    weapon: 'Arcane Bolt',
    desc: 'Ranged magic spell',
    attackType: 'spell',
    attackCooldown: 0.4,
    attackDuration: 0.16,
    projectileSpeed: 540,
    projectileLife: 0.58,
    accentColor: '#b37dff',
  },
  orc: {
    id: 'orc',
    name: 'Orc',
    weapon: 'Spiked Club',
    desc: 'Wide, heavy club smash',
    attackType: 'club',
    attackCooldown: 0.42,
    attackDuration: 0.24,
    attackRange: 72,
    attackHeight: 52,
    accentColor: '#ffad4f',
  },
};

export const CHARACTER_LIST = [CHARACTERS.hero, CHARACTERS.wizard, CHARACTERS.orc];

export const GAME_STATES = {
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  VICTORY: 'VICTORY',
  GAME_OVER: 'GAME_OVER',
};
