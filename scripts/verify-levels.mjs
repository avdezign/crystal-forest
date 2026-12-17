import { PHYSICS, PLAYER_SIZE } from '../src/constants.js';
import { LEVELS } from '../src/levels.js';

// Exact physics jump envelope
const T_UP = Math.abs(PHYSICS.JUMP_VELOCITY) / PHYSICS.GRAVITY;
const H_MAX = (PHYSICS.JUMP_VELOCITY * PHYSICS.JUMP_VELOCITY) / (2 * PHYSICS.GRAVITY);
const G_DOWN = PHYSICS.GRAVITY * PHYSICS.FALL_GRAVITY_MULT;

// Conservative comfortable jump envelope (90% of max height/horizontal reach)
const COMFORT_H_MAX = H_MAX * 0.9;

function maxHorizontalReach(dy) {
  // dy = targetTopY - sourceTopY (negative means jumping UP)
  const climb = -dy;
  if (climb > COMFORT_H_MAX) return -1;
  const dropFromApex = H_MAX - climb;
  const tDown = Math.sqrt(Math.max(0, (2 * dropFromApex) / G_DOWN));
  const totalAir = T_UP + tDown;
  // Include 90% of horizontal run speed + half hitbox width forgiveness
  return PHYSICS.MOVE_SPEED * 0.9 * totalAir + PLAYER_SIZE.WIDTH * 0.5;
}

function getPlatformSpan(p) {
  if (p.isMoving) {
    return {
      minX: p.baseX - (p.rangeX || 0),
      maxX: p.baseX + p.w + (p.rangeX || 0),
      minY: p.baseY - (p.rangeY || 0),
      maxY: p.baseY + (p.rangeY || 0),
      label: `moving(${p.baseX},${p.baseY})`,
    };
  }
  return {
    minX: p.x,
    maxX: p.x + p.w,
    minY: p.y,
    maxY: p.y,
    label: `solid(${p.x},${p.y})`,
  };
}

function canJumpBetween(a, b) {
  const sa = getPlatformSpan(a);
  const sb = getPlatformSpan(b);

  // Horizontal gap between closest reachable edges
  const gapX = Math.max(0, sb.minX - sa.maxX, sa.minX - sb.maxX);

  // Best vertical transition: from highest point of A to lowest point of B
  const dy = sb.maxY - sa.minY;
  const maxReach = maxHorizontalReach(dy);
  if (maxReach < 0) return false;
  return gapX <= maxReach;
}

function verifyLevel(lvl) {
  const errors = [];
  const nodes = [
    ...lvl.solids.map((s, i) => ({ ...s, isMoving: false, id: `S${i}` })),
    ...lvl.movingPlatforms.map((m, i) => ({ ...m, isMoving: true, id: `M${i}` })),
  ];

  // Find starting platform under spawn
  const spawnIdx = nodes.findIndex((n) => {
    const s = getPlatformSpan(n);
    return lvl.spawn.x + PLAYER_SIZE.WIDTH >= s.minX && lvl.spawn.x <= s.maxX && s.minY >= lvl.spawn.y;
  });

  if (spawnIdx < 0) {
    errors.push('Spawn has no supporting platform underneath.');
    return errors;
  }

  // BFS reachability
  const visited = new Set([spawnIdx]);
  const queue = [spawnIdx];
  while (queue.length > 0) {
    const curr = queue.shift();
    for (let next = 0; next < nodes.length; next++) {
      if (visited.has(next)) continue;
      if (canJumpBetween(nodes[curr], nodes[next])) {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  // 1. Check every platform is reachable
  nodes.forEach((n, idx) => {
    if (!visited.has(idx)) {
      errors.push(`Unreachable platform ${n.id} at (${n.x ?? n.baseX}, ${n.y ?? n.baseY})`);
    }
  });

  // 2. Check Portal is on a reachable platform
  const portalReachable = [...visited].some((idx) => {
    const s = getPlatformSpan(nodes[idx]);
    return lvl.portal.x >= s.minX && lvl.portal.x <= s.maxX && Math.abs(s.minY - lvl.portal.y) <= 20;
  });
  if (!portalReachable) {
    errors.push(`Portal at (${lvl.portal.x}, ${lvl.portal.y}) is not on a reachable platform.`);
  }

  // 3. Check Checkpoint (if present) is on a reachable platform
  if (lvl.checkpoint) {
    const cpReachable = [...visited].some((idx) => {
      const s = getPlatformSpan(nodes[idx]);
      return lvl.checkpoint.x >= s.minX && lvl.checkpoint.x <= s.maxX && Math.abs(s.minY - lvl.checkpoint.y) <= 20;
    });
    if (!cpReachable) {
      errors.push(`Checkpoint at (${lvl.checkpoint.x}, ${lvl.checkpoint.y}) is not on a reachable platform.`);
    }
  }

  // 4. Check every Hidden Gem is reachable from at least one reachable platform
  lvl.gems.forEach((g) => {
    const reachable = [...visited].some((idx) => {
      const s = getPlatformSpan(nodes[idx]);
      const gapX = Math.max(0, g.x - s.maxX, s.minX - g.x);
      const dy = g.y - s.minY;
      return dy >= -COMFORT_H_MAX - 20 && dy <= 160 && gapX <= 120;
    });
    if (!reachable) {
      errors.push(`Hidden gem "${g.name}" at (${g.x}, ${g.y}) is not comfortably reachable.`);
    }
  });

  // 5. Check every ground-patrolling enemy sits on a solid platform
  const groundHeights = { slime: 28, owl: 32, imp: 32, polarBear: 32, penguin: 30 };
  lvl.enemies
    .filter((e) => groundHeights[e.type])
    .forEach((e) => {
      const eh = groundHeights[e.type];
      const supported = lvl.solids.some(
        (s) => e.minX >= s.x - 2 && e.maxX <= s.x + s.w + 2 && Math.abs(e.y + eh - s.y) <= 4
      );
      if (!supported) {
        errors.push(`Ground enemy ${e.type} at (${e.x}, ${e.y}) patrol [${e.minX}..${e.maxX}] is not supported by a solid platform.`);
      }
    });

  // 6. Check coins are inside world bounds and not buried inside solid blocks
  lvl.coins.forEach((c, idx) => {
    if (c.x < 10 || c.x > lvl.width - 10 || c.y < 10 || c.y > lvl.height - 10) {
      errors.push(`Coin #${idx} at (${c.x}, ${c.y}) is out of bounds.`);
    }
    const insideSolid = lvl.solids.some(
      (s) => c.x > s.x + 4 && c.x < s.x + s.w - 4 && c.y > s.y + 4 && c.y < s.y + s.h - 4
    );
    if (insideSolid) {
      errors.push(`Coin #${idx} at (${c.x}, ${c.y}) is buried inside a solid platform.`);
    }
  });

  return errors;
}

console.log(`Hero jump physics: max height = ${H_MAX.toFixed(1)}px (comfort ${COMFORT_H_MAX.toFixed(1)}px), flat jump reach = ${maxHorizontalReach(0).toFixed(1)}px`);

let allPassed = true;
for (const lvl of LEVELS) {
  const errs = verifyLevel(lvl);
  if (errs.length === 0) {
    console.log(`PASS: ${lvl.title} (${lvl.solids.length} solids, ${lvl.movingPlatforms.length} moving, ${lvl.coins.length} coins, ${lvl.gems.length} hidden gems)`);
  } else {
    allPassed = false;
    console.error(`FAIL: ${lvl.title}`);
    errs.forEach((e) => console.error(`  - ${e}`));
  }
}

if (!allPassed) {
  process.exit(1);
}
