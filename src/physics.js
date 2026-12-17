import { PHYSICS, PLAYER_SIZE, CHARACTERS } from './constants.js';

export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function createPlayer(spawnX, spawnY, characterId = 'hero') {
  return {
    x: spawnX,
    y: spawnY,
    w: PLAYER_SIZE.WIDTH,
    h: PLAYER_SIZE.HEIGHT,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    wasGrounded: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    invulnTimer: 0,
    hearts: PLAYER_SIZE.MAX_HEARTS,
    scaleX: 1,
    scaleY: 1,
    animTime: 0,
    state: 'idle',
    ridingPlatform: null,
    spawnX,
    spawnY,
    characterId: CHARACTERS[characterId] ? characterId : 'hero',
    attackTimer: 0,
    attackDuration: 0.18,
    attackCooldown: 0,
    attackFacing: 1,
  };
}

export function updateMovingPlatforms(platforms, time) {
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    p.prevX = p.x;
    p.prevY = p.y;
    const phase = time * p.speed + (p.phase || 0);
    const wave = Math.sin(phase);
    p.x = p.baseX + wave * (p.rangeX || 0);
    p.y = p.baseY + Math.sin(phase * (p.yFreqMult || 1) + (p.yPhase || 0)) * (p.rangeY || 0);
    p.dx = p.x - p.prevX;
    p.dy = p.y - p.prevY;
  }
}

export function updateEnemies(enemies, dt, time) {
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) {
      if (e.deathTimer > 0) e.deathTimer -= dt;
      continue;
    }
    if (e.hitFlash > 0) e.hitFlash -= dt;

    if (e.behavior === 'ground') {
      e.x += e.vx * dt;
      if (e.x <= e.minX) {
        e.x = e.minX;
        e.vx = Math.abs(e.vx);
      } else if (e.x + e.w >= e.maxX) {
        e.x = e.maxX - e.w;
        e.vx = -Math.abs(e.vx);
      }
      e.facing = e.vx >= 0 ? 1 : -1;
      e.animTime += dt * (e.type === 'penguin' ? 8.5 : 5.4);
    } else {
      const prevX = e.x;
      const t = time * e.speed + (e.phase || 0);
      e.x = e.baseX + Math.sin(t) * (e.rangeX || 0);
      e.y = e.baseY + Math.sin(t * (e.bobMult || 2) + (e.bobPhase || 0)) * (e.rangeY || 18);
      if (Math.abs(e.x - prevX) > 0.05) {
        e.facing = e.x >= prevX ? 1 : -1;
      }
      e.animTime += dt * 8.2;
    }
  }
}

export function updateProjectiles(levelState, dt, hooks) {
  const { projectiles, solids, enemies } = levelState;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (p.life <= 0 || p.x < -40 || p.x > levelState.width + 40) {
      projectiles.splice(i, 1);
      continue;
    }

    const pBox = { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 };

    // Hit solid wall
    let hitWall = false;
    for (let s = 0; s < solids.length; s++) {
      if (rectsOverlap(pBox, solids[s])) {
        hitWall = true;
        break;
      }
    }
    if (hitWall) {
      hooks.onProjectilePop(p);
      projectiles.splice(i, 1);
      continue;
    }

    // Hit enemy
    let hitEnemy = false;
    for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
      const e = enemies[eIdx];
      if (!e.alive) continue;
      if (rectsOverlap(pBox, e)) {
        e.alive = false;
        e.deathTimer = 0.25;
        e.hitFlash = 0.2;
        hooks.onEnemyDefeatedByAttack(e, 'spell');
        hooks.onProjectilePop(p);
        hitEnemy = true;
        break;
      }
    }
    if (hitEnemy) {
      projectiles.splice(i, 1);
    }
  }
}

export function stepPlayerPhysics(player, levelState, input, dt, hooks, playerSpeedMult = 1) {
  const { solids, movingPlatforms, enemies, coins, gems, thorns, secrets, checkpoint, portal } = levelState;
  const charDef = CHARACTERS[player.characterId] || CHARACTERS.hero;

  player.wasGrounded = player.grounded;
  const prevBottom = player.y + player.h;

  // Carry player with moving platform before applying player velocity
  if (player.grounded && player.ridingPlatform) {
    player.x += player.ridingPlatform.dx;
    player.y += player.ridingPlatform.dy;
  }

  // Timers
  if (player.invulnTimer > 0) {
    player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  }
  if (player.attackTimer > 0) {
    player.attackTimer = Math.max(0, player.attackTimer - dt);
  }
  if (player.attackCooldown > 0) {
    player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  }
  if (player.grounded) {
    player.coyoteTimer = PHYSICS.COYOTE_TIME;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  if (input.jumpPressed) {
    player.jumpBufferTimer = PHYSICS.JUMP_BUFFER_TIME;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  // Horizontal movement (scaled slightly on higher New Game+ loops)
  const maxMoveSpeed = PHYSICS.MOVE_SPEED * playerSpeedMult;
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    player.facing = moveDir;
    const accel = (player.grounded ? PHYSICS.GROUND_ACCEL : PHYSICS.AIR_ACCEL) * playerSpeedMult;
    player.vx += moveDir * accel * dt;
    if (Math.abs(player.vx) > maxMoveSpeed) {
      player.vx = moveDir * maxMoveSpeed;
    }
  } else {
    // Slightly slicker deceleration in frozen biome, still super responsive
    const iceDecelFactor = levelState.theme.biome === 'frozen' && player.grounded ? 0.55 : 1;
    const decel = (player.grounded ? PHYSICS.GROUND_DECEL : PHYSICS.AIR_DECEL) * iceDecelFactor;
    if (Math.abs(player.vx) <= decel * dt) {
      player.vx = 0;
    } else {
      player.vx -= Math.sign(player.vx) * decel * dt;
    }
  }

  // Attack trigger (Hero Sword, Wizard Spell, Orc Club)
  if (input.attackPressed && player.attackCooldown <= 0) {
    player.attackTimer = charDef.attackDuration;
    player.attackDuration = charDef.attackDuration;
    player.attackCooldown = charDef.attackCooldown;
    player.attackFacing = player.facing;
    player.scaleX = 1.16;
    player.scaleY = 0.9;

    if (charDef.attackType === 'spell') {
      const boltX = player.x + player.w * 0.5 + player.facing * 18;
      const boltY = player.y + player.h * 0.45;
      levelState.projectiles.push({
        x: boltX,
        y: boltY,
        vx: player.facing * charDef.projectileSpeed * playerSpeedMult,
        vy: 0,
        r: 9,
        life: charDef.projectileLife,
        color: charDef.accentColor,
      });
    }
    hooks.onAttack(player, charDef);
  }

  // Jump execution (coyote time + jump buffer)
  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = PHYSICS.JUMP_VELOCITY;
    player.grounded = false;
    player.ridingPlatform = null;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.scaleX = 0.78;
    player.scaleY = 1.24;
    hooks.onJump(player);
  }

  // Variable jump height on early release
  if (input.jumpReleased && player.vy < -120) {
    player.vy *= PHYSICS.JUMP_CUT_MULT;
  }

  // Gravity
  const grav = player.vy > 0 ? PHYSICS.GRAVITY * PHYSICS.FALL_GRAVITY_MULT : PHYSICS.GRAVITY;
  player.vy = Math.min(PHYSICS.MAX_FALL_SPEED, player.vy + grav * dt);

  // Build combined solid colliders list
  const allSolids = solids.concat(movingPlatforms);

  // Move X and resolve
  player.x += player.vx * dt;
  if (player.x < 0) {
    player.x = 0;
    player.vx = 0;
  } else if (player.x + player.w > levelState.width) {
    player.x = levelState.width - player.w;
    player.vx = 0;
  }

  for (let i = 0; i < allSolids.length; i++) {
    const s = allSolids[i];
    if (rectsOverlap(player, s)) {
      if (player.vx > 0) {
        player.x = s.x - player.w;
        player.vx = 0;
      } else if (player.vx < 0) {
        player.x = s.x + s.w;
        player.vx = 0;
      }
    }
  }

  // Move Y and resolve
  player.y += player.vy * dt;
  player.grounded = false;
  player.ridingPlatform = null;

  for (let i = 0; i < allSolids.length; i++) {
    const s = allSolids[i];
    if (rectsOverlap(player, s)) {
      if (player.vy >= 0) {
        player.y = s.y - player.h;
        if (!player.wasGrounded && player.vy > 180) {
          player.scaleX = 1.22;
          player.scaleY = 0.78;
          hooks.onLand(player);
        }
        player.vy = 0;
        player.grounded = true;
        if (s.isMoving) {
          player.ridingPlatform = s;
        }
      } else if (player.vy < 0) {
        player.y = s.y + s.h;
        player.vy = 0;
      }
    }
  }

  // Handle upward-moving platform catching player cleanly
  if (!player.grounded) {
    for (let i = 0; i < movingPlatforms.length; i++) {
      const m = movingPlatforms[i];
      if (
        m.dy < 0 &&
        player.x + player.w > m.x + 2 &&
        player.x < m.x + m.w - 2 &&
        prevBottom <= m.prevY + 6 &&
        player.y + player.h >= m.y
      ) {
        player.y = m.y - player.h;
        player.vy = 0;
        player.grounded = true;
        player.ridingPlatform = m;
        break;
      }
    }
  }

  // Active melee hitbox check (Sword or Club)
  if (player.attackTimer > 0 && (charDef.attackType === 'sword' || charDef.attackType === 'club')) {
    const range = charDef.attackRange;
    const ah = charDef.attackHeight;
    const hitX = player.attackFacing > 0 ? player.x + player.w - 4 : player.x - range + 4;
    const hitY = player.y + player.h * 0.5 - ah * 0.52;
    const meleeBox = { x: hitX, y: hitY, w: range, h: ah };

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive) continue;
      if (rectsOverlap(meleeBox, e)) {
        e.alive = false;
        e.deathTimer = 0.25;
        e.hitFlash = 0.2;
        hooks.onEnemyDefeatedByAttack(e, charDef.attackType);
      }
    }
  }

  // Smooth squash & stretch recovery
  player.scaleX += (1 - player.scaleX) * Math.min(1, dt * 14);
  player.scaleY += (1 - player.scaleY) * Math.min(1, dt * 14);

  // Animation state
  if (!player.grounded) {
    player.state = player.vy < 0 ? 'jump' : 'fall';
  } else if (Math.abs(player.vx) > 20) {
    player.state = 'run';
  } else {
    player.state = 'idle';
  }
  player.animTime += dt * (player.state === 'run' ? 11 : 3.5);

  // Secret illusory wall fade & reveal
  for (let i = 0; i < secrets.length; i++) {
    const sec = secrets[i];
    const expanded = { x: sec.x - 10, y: sec.y - 10, w: sec.w + 20, h: sec.h + 20 };
    const inside = rectsOverlap(player, expanded);
    const targetAlpha = inside ? 0.16 : 1;
    sec.alpha += (targetAlpha - sec.alpha) * Math.min(1, dt * 9);
    if (inside && !sec.discovered) {
      sec.discovered = true;
      hooks.onSecretReveal(sec);
    }
  }

  // Crystal coins collection
  for (let i = 0; i < coins.length; i++) {
    const c = coins[i];
    if (c.collected) continue;
    const dx = player.x + player.w * 0.5 - c.x;
    const dy = player.y + player.h * 0.5 - c.y;
    if (dx * dx + dy * dy < 24 * 24) {
      c.collected = true;
      hooks.onCoinCollect(c);
    }
  }

  // Hidden Giant Gems / Star Relics
  for (let i = 0; i < gems.length; i++) {
    const g = gems[i];
    if (g.collected) continue;
    const dx = player.x + player.w * 0.5 - g.x;
    const dy = player.y + player.h * 0.5 - g.y;
    if (dx * dx + dy * dy < 30 * 30) {
      g.collected = true;
      hooks.onGemCollect(g);
    }
  }

  // Checkpoint lantern
  if (checkpoint && !checkpoint.activated) {
    const cpBox = { x: checkpoint.x - 22, y: checkpoint.y - 52, w: 44, h: 56 };
    if (rectsOverlap(player, cpBox)) {
      checkpoint.activated = true;
      player.spawnX = checkpoint.x - player.w * 0.5;
      player.spawnY = checkpoint.y - player.h - 2;
      hooks.onCheckpoint(checkpoint);
    }
  }

  // Enemy collisions (stomp vs damage)
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    const eBox = { x: e.x + 3, y: e.y + 3, w: e.w - 6, h: e.h - 4 };
    if (rectsOverlap(player, eBox)) {
      const isStomp = player.vy > 0 && prevBottom <= e.y + e.h * 0.58;
      if (isStomp) {
        e.alive = false;
        e.deathTimer = 0.25;
        e.hitFlash = 0.2;
        player.vy = input.jumpHeld ? PHYSICS.STOMP_HIGH_BOUNCE : PHYSICS.STOMP_BOUNCE;
        player.grounded = false;
        player.scaleX = 1.24;
        player.scaleY = 0.76;
        hooks.onEnemyStomp(e, player);
      } else if (player.invulnTimer <= 0) {
        const pushDir = player.x + player.w * 0.5 < e.x + e.w * 0.5 ? -1 : 1;
        player.vx = pushDir * PHYSICS.KNOCKBACK_X;
        player.vy = PHYSICS.KNOCKBACK_Y;
        player.invulnTimer = PHYSICS.INVULN_DURATION;
        hooks.onPlayerDamage(player, false);
      }
    }
  }

  // Thorn / Lava / Ice-spike hazards
  for (let i = 0; i < thorns.length; i++) {
    const t = thorns[i];
    const tBox = { x: t.x + 4, y: t.y + 6, w: t.w - 8, h: t.h - 6 };
    if (rectsOverlap(player, tBox)) {
      if (player.invulnTimer <= 0) {
        hooks.onPlayerDamage(player, true);
      } else {
        hooks.onHazardRespawn(player);
      }
      return;
    }
  }

  // Pit fall check
  if (player.y > levelState.height + 90) {
    hooks.onPlayerDamage(player, true);
    return;
  }

  // Portal check
  if (portal) {
    const pBox = { x: portal.x - 24, y: portal.y - 68, w: 48, h: 70 };
    if (rectsOverlap(player, pBox)) {
      hooks.onPortalReached(portal);
    }
  }
}
