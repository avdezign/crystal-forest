import { VIEW_WIDTH, VIEW_HEIGHT } from './constants.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.motes = [];
    for (let i = 0; i < 54; i++) {
      this.motes.push({
        x: Math.random() * VIEW_WIDTH,
        y: Math.random() * VIEW_HEIGHT,
        r: 1.5 + Math.random() * 2.8,
        speedX: 8 + Math.random() * 18,
        speedY: 16 + Math.random() * 26,
        phase: Math.random() * Math.PI * 2,
        depth: 0.3 + Math.random() * 0.8,
      });
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(VIEW_WIDTH * dpr);
    this.canvas.height = Math.round(VIEW_HEIGHT * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  renderScene(levelState, player, camera, particles, time, shakeX, shakeY, coinProgress) {
    const ctx = this.ctx;
    const theme = levelState.theme;

    ctx.save();
    this._drawParallaxBackground(ctx, theme, camera.x, time);

    // Apply camera + screen shake
    ctx.save();
    ctx.translate(-Math.round(camera.x) + shakeX, -Math.round(camera.y) + shakeY);

    // Decorative props
    this._drawWorldProps(ctx, levelState, time);

    // Solid platforms
    for (let i = 0; i < levelState.solids.length; i++) {
      this._drawSolidPlatform(ctx, levelState.solids[i], theme);
    }

    // Moving platforms
    for (let i = 0; i < levelState.movingPlatforms.length; i++) {
      this._drawMovingPlatform(ctx, levelState.movingPlatforms[i], theme, time);
    }

    // Hazards (thorns / lava / ice spikes)
    for (let i = 0; i < levelState.thorns.length; i++) {
      this._drawHazard(ctx, levelState.thorns[i], theme, time);
    }

    // Checkpoint lantern
    if (levelState.checkpoint) {
      this._drawCheckpoint(ctx, levelState.checkpoint, time);
    }

    // Glowing portal
    if (levelState.portal) {
      this._drawPortal(ctx, levelState.portal, theme, time, coinProgress);
    }

    // Crystal coins
    for (let i = 0; i < levelState.coins.length; i++) {
      if (!levelState.coins[i].collected) {
        this._drawCoin(ctx, levelState.coins[i], time);
      }
    }

    // Hidden Giant Gems / Star Relics
    for (let i = 0; i < levelState.gems.length; i++) {
      if (!levelState.gems[i].collected) {
        this._drawGem(ctx, levelState.gems[i], time);
      }
    }

    // Enemies
    for (let i = 0; i < levelState.enemies.length; i++) {
      const e = levelState.enemies[i];
      if (e.alive || e.deathTimer > 0) {
        this._drawEnemy(ctx, e, theme, time);
      }
    }

    // Wizard spell projectiles
    if (levelState.projectiles) {
      for (let i = 0; i < levelState.projectiles.length; i++) {
        this._drawProjectile(ctx, levelState.projectiles[i], time);
      }
    }

    // Player character & melee swing visual
    if (player) {
      this._drawPlayer(ctx, player, time);
    }

    // Illusory secret walls
    for (let i = 0; i < levelState.secrets.length; i++) {
      this._drawSecretWall(ctx, levelState.secrets[i], theme, time);
    }

    // Particles & floating texts
    if (particles) {
      particles.render(ctx);
    }

    ctx.restore();

    // Foreground atmosphere (pollen / embers / snowflakes / lava glow)
    this._drawForegroundAtmosphere(ctx, theme, camera.x, time);
    ctx.restore();
  }

  _drawParallaxBackground(ctx, theme, camX, time) {
    const biome = theme.biome || 'forest';

    // Sky / Cavern gradient
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    sky.addColorStop(0, theme.skyTop);
    sky.addColorStop(0.55, theme.skyMid);
    sky.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

    if (biome === 'underground') {
      // Cavern ceiling stalactites (parallax 0.2)
      ctx.fillStyle = '#140608';
      const offset = (camX * 0.2) % 90;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let x = -offset - 90; x <= VIEW_WIDTH + 90; x += 90) {
        const len = 55 + ((Math.abs(Math.round(x + camX * 0.2)) * 37) % 75);
        ctx.lineTo(x, 0);
        ctx.lineTo(x + 45, len);
        ctx.lineTo(x + 90, 0);
      }
      ctx.closePath();
      ctx.fill();

      // Distant volcanic rock pillars
      this._drawMountainLayer(ctx, camX * 0.16, 460, 110, 260, theme.mountainFar);
      this._drawMountainLayer(ctx, camX * 0.3 + 90, 540, 85, 190, theme.mountainNear);

      // Glowing subterranean magma river along the very bottom
      const lavaGrad = ctx.createLinearGradient(0, VIEW_HEIGHT - 120, 0, VIEW_HEIGHT);
      lavaGrad.addColorStop(0, 'rgba(255, 85, 20, 0)');
      lavaGrad.addColorStop(0.65, 'rgba(255, 90, 25, 0.38)');
      lavaGrad.addColorStop(1, 'rgba(255, 160, 45, 0.72)');
      ctx.fillStyle = lavaGrad;
      ctx.fillRect(0, VIEW_HEIGHT - 120, VIEW_WIDTH, 120);
      return;
    }

    // Sun / Moon orb
    const orbX = VIEW_WIDTH * 0.78 - ((camX * 0.03) % 240);
    const orbY = 122;
    const halo = ctx.createRadialGradient(orbX, orbY, 16, orbX, orbY, 175);
    halo.addColorStop(0, theme.sunColor);
    halo.addColorStop(0.32, theme.sunGlow);
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 175, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.sunColor;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 36, 0, Math.PI * 2);
    ctx.fill();

    // Aurora borealis ribbons in Frozen biome
    if (biome === 'frozen') {
      ctx.save();
      for (let band = 0; band < 2; band++) {
        const auroraGrad = ctx.createLinearGradient(0, 40, 0, 290);
        auroraGrad.addColorStop(0, 'rgba(80, 255, 210, 0)');
        auroraGrad.addColorStop(0.5, band === 0 ? 'rgba(90, 255, 215, 0.22)' : 'rgba(155, 130, 255, 0.18)');
        auroraGrad.addColorStop(1, 'rgba(80, 220, 255, 0)');
        ctx.fillStyle = auroraGrad;
        ctx.beginPath();
        ctx.moveTo(0, 280);
        for (let x = 0; x <= VIEW_WIDTH; x += 32) {
          const y = 120 + band * 45 + Math.sin(x * 0.006 + time * 0.9 + band * 2) * 34;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(VIEW_WIDTH, 290);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Twinkling stars in night/dusk/frozen themes
    if (theme.audioTheme >= 1 || biome === 'frozen') {
      ctx.fillStyle = 'rgba(235, 248, 255, 0.8)';
      for (let i = 0; i < 36; i++) {
        const sx = (i * 197 + 41) % VIEW_WIDTH;
        const sy = (i * 89 + 23) % 270;
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.8 + i));
        ctx.globalAlpha = twinkle * (theme.audioTheme === 2 || biome === 'frozen' ? 0.85 : 0.42);
        ctx.beginPath();
        ctx.arc(sx, sy, i % 3 === 0 ? 2 : 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    if (biome === 'clouds') {
      // Distant billowing background cloud banks
      this._drawCloudBank(ctx, camX * 0.14, 465, 130, theme.mountainFar);
      this._drawCloudBank(ctx, camX * 0.28 + 180, 560, 155, theme.mountainNear);
      this._drawCloudBank(ctx, camX * 0.45 + 60, 650, 175, theme.pineFar);
      return;
    }

    // Distant mountains + pine silhouettes (Forest & Frozen)
    this._drawMountainLayer(ctx, camX * 0.12, 430, 120, 320, theme.mountainFar);
    this._drawMountainLayer(ctx, camX * 0.24 + 140, 490, 95, 240, theme.mountainNear);
    this._drawPineLayer(ctx, camX * 0.38, 565, 110, 88, theme.pineFar);
    this._drawPineLayer(ctx, camX * 0.56 + 42, 625, 138, 108, theme.pineNear);
  }

  _drawCloudBank(ctx, offset, baseY, puffSize, color) {
    ctx.save();
    ctx.fillStyle = color;
    const spacing = puffSize * 1.15;
    const startIdx = Math.floor(offset / spacing) - 2;
    const count = Math.ceil(VIEW_WIDTH / spacing) + 5;
    ctx.beginPath();
    ctx.moveTo(-40, VIEW_HEIGHT);
    for (let i = startIdx; i < startIdx + count; i++) {
      const cx = i * spacing - offset;
      const r = puffSize * (0.65 + ((Math.abs(i * 41) % 10) / 10) * 0.45);
      const cy = baseY + Math.sin(i * 1.7) * 24;
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.fillRect(0, baseY + 18, VIEW_WIDTH, VIEW_HEIGHT - baseY);
    ctx.restore();
  }

  _drawMountainLayer(ctx, offset, baseY, amp, period, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_HEIGHT);
    for (let x = -40; x <= VIEW_WIDTH + 40; x += 28) {
      const wx = x + offset;
      const h =
        Math.sin(wx / period) * amp * 0.6 +
        Math.sin(wx / (period * 0.48) + 1.4) * amp * 0.35 +
        Math.cos(wx / (period * 1.9)) * amp * 0.25;
      ctx.lineTo(x, baseY - Math.abs(h));
    }
    ctx.lineTo(VIEW_WIDTH, VIEW_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }

  _drawPineLayer(ctx, offset, baseY, treeH, spacing, color) {
    ctx.fillStyle = color;
    const startIdx = Math.floor(offset / spacing) - 2;
    const count = Math.ceil(VIEW_WIDTH / spacing) + 5;
    for (let i = startIdx; i < startIdx + count; i++) {
      const screenX = i * spacing - offset;
      const scale = 0.78 + ((Math.abs(i * 73) % 10) / 10) * 0.42;
      const h = treeH * scale;
      const w = spacing * 0.62 * scale;
      const topY = baseY - h;

      ctx.beginPath();
      ctx.moveTo(screenX, topY);
      ctx.lineTo(screenX - w * 0.55, topY + h * 0.45);
      ctx.lineTo(screenX - w * 0.28, topY + h * 0.42);
      ctx.lineTo(screenX - w * 0.72, topY + h * 0.85);
      ctx.lineTo(screenX - w * 0.42, topY + h * 0.82);
      ctx.lineTo(screenX - w * 0.85, baseY + 120);
      ctx.lineTo(screenX + w * 0.85, baseY + 120);
      ctx.lineTo(screenX + w * 0.42, topY + h * 0.82);
      ctx.lineTo(screenX + w * 0.72, topY + h * 0.85);
      ctx.lineTo(screenX + w * 0.28, topY + h * 0.42);
      ctx.lineTo(screenX + w * 0.55, topY + h * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  }

  _drawWorldProps(ctx, levelState, time) {
    const theme = levelState.theme;
    const biome = theme.biome || 'forest';
    if (biome === 'clouds') return;

    for (let i = 0; i < levelState.solids.length; i++) {
      const s = levelState.solids[i];
      if (s.w < 160 || s.h < 60) continue;
      const count = Math.min(3, Math.floor(s.w / 140));
      for (let k = 0; k < count; k++) {
        const px = s.x + 55 + k * 135;
        const py = s.y;
        ctx.save();
        if (biome === 'underground') {
          // Glowing magma crystals
          ctx.fillStyle = 'rgba(255, 130, 50, 0.36)';
          ctx.beginPath();
          ctx.moveTo(px - 7, py);
          ctx.lineTo(px - 2, py - 20);
          ctx.lineTo(px + 4, py);
          ctx.moveTo(px + 3, py);
          ctx.lineTo(px + 9, py - 14);
          ctx.lineTo(px + 13, py);
          ctx.fill();
        } else if (biome === 'frozen') {
          // Gleaming ice crystal spire
          ctx.fillStyle = 'rgba(180, 245, 255, 0.42)';
          ctx.beginPath();
          ctx.moveTo(px - 7, py);
          ctx.lineTo(px, py - 24);
          ctx.lineTo(px + 7, py);
          ctx.closePath();
          ctx.fill();
        } else if (theme.audioTheme === 2) {
          ctx.fillStyle = 'rgba(110, 240, 255, 0.28)';
          ctx.beginPath();
          ctx.moveTo(px - 8, py);
          ctx.lineTo(px - 3, py - 24);
          ctx.lineTo(px + 4, py);
          ctx.moveTo(px + 2, py);
          ctx.lineTo(px + 9, py - 16);
          ctx.lineTo(px + 14, py);
          ctx.fill();
        } else {
          ctx.strokeStyle = theme.groundEdge;
          ctx.lineWidth = 2.5;
          ctx.lineCap = 'round';
          const sway = Math.sin(time * 2.2 + px * 0.05) * 3;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.quadraticCurveTo(px - 4 + sway, py - 10, px - 7 + sway, py - 16);
          ctx.moveTo(px + 4, py);
          ctx.quadraticCurveTo(px + 6 + sway, py - 12, px + 10 + sway, py - 18);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  _drawCloudPlatform(ctx, x, y, w, h, theme, isMoving) {
    ctx.save();
    // Soft shadow underside
    ctx.fillStyle = theme.groundDark;
    this._roundRect(ctx, x + 4, y + 10, w - 8, Math.max(16, h - 8), 16);
    ctx.fill();

    // Main fluffy cloud body
    ctx.fillStyle = isMoving ? theme.platformBody : theme.groundBody;
    this._roundRect(ctx, x, y + 4, w, Math.max(18, h - 6), 16);
    ctx.fill();

    // Billowy cloud puffs along top edge (aligned nicely with collision top `y`)
    ctx.fillStyle = isMoving ? theme.platformTop : theme.groundTop;
    const puffStep = 28;
    const count = Math.max(3, Math.floor(w / puffStep));
    const actualStep = (w - 24) / Math.max(1, count - 1);
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const px = x + 12 + i * actualStep;
      const r = 13 + (i % 2 === 0 ? 4 : 1);
      ctx.moveTo(px + r, y + 11);
      ctx.arc(px, y + 11, r, 0, Math.PI * 2);
    }
    ctx.fill();

    // Bright sunlit top rim
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    this._roundRect(ctx, x + 8, y + 1, Math.max(8, w - 16), 5, 3);
    ctx.fill();
    ctx.restore();
  }

  _drawSolidPlatform(ctx, s, theme) {
    const biome = theme.biome || 'forest';
    if (biome === 'clouds') {
      this._drawCloudPlatform(ctx, s.x, s.y, s.w, s.h, theme, false);
      return;
    }

    const r = 8;
    const bodyGrad = ctx.createLinearGradient(0, s.y, 0, s.y + Math.min(s.h, 120));
    bodyGrad.addColorStop(0, theme.groundBody);
    bodyGrad.addColorStop(1, theme.groundDark);

    ctx.fillStyle = bodyGrad;
    this._roundRect(ctx, s.x, s.y, s.w, s.h, r);
    ctx.fill();

    // Biome texture accents
    ctx.fillStyle = biome === 'underground' ? 'rgba(255, 110, 40, 0.16)' : 'rgba(255, 255, 255, 0.08)';
    for (let bx = s.x + 16; bx < s.x + s.w - 22; bx += 44) {
      ctx.fillRect(bx, s.y + 18, 22, 6);
      if (s.h > 50) {
        ctx.fillRect(bx + 12, s.y + 36, 16, 5);
      }
    }

    // Top cap (moss / volcanic crust / snow)
    ctx.fillStyle = theme.groundTop;
    this._roundRect(ctx, s.x - 1, s.y, s.w + 2, Math.min(13, s.h * 0.5), 6);
    ctx.fill();

    ctx.fillStyle = theme.groundEdge;
    ctx.fillRect(s.x + 6, s.y + 1, Math.max(0, s.w - 12), 3);

    // Hanging icicles on thin floating ice ledges
    if (biome === 'frozen' && s.h <= 45) {
      ctx.fillStyle = 'rgba(180, 244, 255, 0.78)';
      for (let ix = s.x + 14; ix < s.x + s.w - 14; ix += 26) {
        const ilen = 9 + ((ix * 13) % 10);
        ctx.beginPath();
        ctx.moveTo(ix - 4, s.y + s.h - 2);
        ctx.lineTo(ix, s.y + s.h + ilen);
        ctx.lineTo(ix + 4, s.y + s.h - 2);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  _drawMovingPlatform(ctx, p, theme, time) {
    if (theme.biome === 'clouds') {
      this._drawCloudPlatform(ctx, p.x, p.y, p.w, p.h, theme, true);
      return;
    }

    ctx.save();
    const glow = ctx.createRadialGradient(
      p.x + p.w * 0.5,
      p.y + p.h,
      4,
      p.x + p.w * 0.5,
      p.y + p.h,
      p.w * 0.55
    );
    glow.addColorStop(0, theme.portalPrimary + '66');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - 10, p.y + p.h - 4, p.w + 20, 26);

    ctx.fillStyle = theme.platformBody;
    this._roundRect(ctx, p.x, p.y, p.w, p.h, 8);
    ctx.fill();

    ctx.fillStyle = theme.platformTop;
    this._roundRect(ctx, p.x, p.y, p.w, 10, 6);
    ctx.fill();

    const pulse = 0.65 + 0.35 * Math.sin(time * 5);
    ctx.fillStyle = theme.portalPrimary;
    ctx.globalAlpha = pulse;
    const cx = p.x + p.w * 0.5;
    ctx.beginPath();
    ctx.arc(cx - 18, p.y + p.h * 0.65, 3, 0, Math.PI * 2);
    ctx.arc(cx, p.y + p.h * 0.65, 4, 0, Math.PI * 2);
    ctx.arc(cx + 18, p.y + p.h * 0.65, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawHazard(ctx, t, theme, time) {
    const biome = theme.biome || 'forest';
    ctx.save();

    if (biome === 'underground') {
      // Animated bubbling fire & lava pool
      const grad = ctx.createLinearGradient(0, t.y, 0, t.y + t.h);
      grad.addColorStop(0, '#ffe066');
      grad.addColorStop(0.5, '#ff6b2b');
      grad.addColorStop(1, '#b81d13');
      ctx.fillStyle = grad;
      this._roundRect(ctx, t.x, t.y + 4, t.w, t.h - 2, 5);
      ctx.fill();

      // Dancing flames
      const count = Math.max(3, Math.floor(t.w / 14));
      const step = t.w / count;
      for (let i = 0; i < count; i++) {
        const fx = t.x + i * step + step * 0.5;
        const fh = 8 + Math.abs(Math.sin(time * 7.5 + i * 1.3)) * 10;
        ctx.fillStyle = i % 2 === 0 ? '#ff9f1c' : '#ffe66d';
        ctx.beginPath();
        ctx.moveTo(fx - step * 0.45, t.y + 8);
        ctx.quadraticCurveTo(fx, t.y + 4 - fh, fx + step * 0.45, t.y + 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    const spikeW = 14;
    const count = Math.max(2, Math.floor(t.w / spikeW));
    const step = t.w / count;
    const pulse = 0.72 + 0.28 * Math.sin(time * 4);

    for (let i = 0; i < count; i++) {
      const sx = t.x + i * step;
      ctx.fillStyle = biome === 'frozen' ? '#2c6c9c' : '#3b1024';
      ctx.beginPath();
      ctx.moveTo(sx, t.y + t.h);
      ctx.lineTo(sx + step * 0.5, t.y);
      ctx.lineTo(sx + step, t.y + t.h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle =
        biome === 'frozen'
          ? `rgba(175, 246, 255, ${pulse})`
          : biome === 'clouds'
            ? `rgba(140, 232, 255, ${pulse})`
            : `rgba(255, 78, 122, ${pulse})`;
      ctx.beginPath();
      ctx.moveTo(sx + step * 0.28, t.y + t.h * 0.72);
      ctx.lineTo(sx + step * 0.5, t.y + 2);
      ctx.lineTo(sx + step * 0.72, t.y + t.h * 0.72);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSecretWall(ctx, sec, theme, time) {
    if (sec.alpha <= 0.05) return;
    ctx.save();
    ctx.globalAlpha = sec.alpha;

    const grad = ctx.createLinearGradient(sec.x, sec.y, sec.x, sec.y + sec.h);
    grad.addColorStop(0, theme.pineFar);
    grad.addColorStop(1, theme.groundDark);
    ctx.fillStyle = grad;
    this._roundRect(ctx, sec.x, sec.y, sec.w, sec.h, 6);
    ctx.fill();

    ctx.fillStyle = theme.groundTop;
    for (let vx = sec.x + 8; vx < sec.x + sec.w - 8; vx += 20) {
      const vineLen = 18 + ((vx * 17) % 28);
      ctx.fillRect(vx, sec.y, 7, Math.min(vineLen, sec.h - 6));
    }

    const glint = Math.max(0, Math.sin(time * 2.4 + sec.x * 0.02));
    if (glint > 0.75) {
      ctx.fillStyle = 'rgba(255, 255, 210, 0.65)';
      ctx.beginPath();
      ctx.arc(sec.x + 12, sec.y + sec.h * 0.45, 2.5 * glint, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawCoin(ctx, c, time) {
    const bob = Math.sin(time * 4.2 + c.phase) * 4.5;
    const spinWidth = 0.45 + 0.55 * Math.abs(Math.cos(time * 3.2 + c.phase));
    const cx = c.x;
    const cy = c.y + bob;

    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 18);
    glow.addColorStop(0, 'rgba(110, 250, 255, 0.55)');
    glow.addColorStop(1, 'rgba(110, 250, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();

    const rx = 10 * spinWidth;
    const ry = 13;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx + rx, cy);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx, cy);
    ctx.closePath();
    ctx.fillStyle = '#5cf2ff';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx, cy);
    ctx.closePath();
    ctx.fillStyle = '#c2ffff';
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  _drawGem(ctx, g, time) {
    const bob = Math.sin(time * 3.4 + g.phase) * 6;
    const cx = g.x;
    const cy = g.y + bob;
    const pulse = 1 + 0.08 * Math.sin(time * 5 + g.phase);

    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
    glow.addColorStop(0, g.color + 'bb');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    ctx.fillStyle = g.color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + time * 0.7;
      const rad = i % 2 === 0 ? 17 : 8;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawCheckpoint(ctx, cp, time) {
    ctx.save();
    const x = cp.x;
    const y = cp.y;

    ctx.fillStyle = '#4e3729';
    ctx.fillRect(x - 3, y - 52, 6, 52);
    ctx.fillRect(x - 3, y - 52, 18, 4);

    const lx = x + 12;
    const ly = y - 38;
    if (cp.activated) {
      const flicker = 28 + Math.sin(time * 12) * 4;
      const glow = ctx.createRadialGradient(lx, ly, 3, lx, ly, flicker);
      glow.addColorStop(0, 'rgba(255, 240, 150, 0.95)');
      glow.addColorStop(0.5, 'rgba(255, 170, 60, 0.45)');
      glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, flicker, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = cp.activated ? '#ffe680' : '#4a5568';
    this._roundRect(ctx, lx - 6, ly - 8, 12, 16, 4);
    ctx.fill();
    ctx.strokeStyle = '#2b201a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  _drawPortal(ctx, portal, theme, time, coinProgress) {
    ctx.save();
    const x = portal.x;
    const y = portal.y - 42;
    const ratio = coinProgress && coinProgress.total > 0 ? coinProgress.collected / coinProgress.total : 0;
    const intensity = 0.8 + ratio * 0.45;

    const aura = ctx.createRadialGradient(x, y, 8, x, y, 64 * intensity);
    aura.addColorStop(0, theme.portalPrimary + 'cc');
    aura.addColorStop(0.5, theme.portalSecondary + '44');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, 64 * intensity, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#d9e8ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, y, 24, 38, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 2.2);
    const swirl = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
    swirl.addColorStop(0, '#ffffff');
    swirl.addColorStop(0.4, theme.portalPrimary);
    swirl.addColorStop(1, theme.portalSecondary);
    ctx.fillStyle = swirl;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + time * 1.4;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 14, Math.sin(a) * 24, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (coinProgress) {
      ctx.font = '700 13px "Avenir Next", "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = `✦ ${coinProgress.collected} / ${coinProgress.total}`;
      const pillW = 74;
      ctx.fillStyle = 'rgba(10, 18, 30, 0.72)';
      this._roundRect(ctx, x - pillW * 0.5, y - 62, pillW, 22, 11);
      ctx.fill();
      ctx.fillStyle = '#9efcff';
      ctx.fillText(label, x, y - 47);
    }

    ctx.restore();
  }

  _drawProjectile(ctx, p, time) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, p.r * 2.4);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.4, p.color);
    glow.addColorStop(1, 'rgba(179, 125, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, p.r * 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(time * 14);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.lineTo(Math.cos(a) * p.r * 1.25, Math.sin(a) * p.r * 1.25);
      ctx.lineTo(Math.cos(a + Math.PI / 4) * p.r * 0.45, Math.sin(a + Math.PI / 4) * p.r * 0.45);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawEnemy(ctx, e, theme, time) {
    ctx.save();
    const cx = e.x + e.w * 0.5;
    const cy = e.y + e.h * 0.5;

    if (!e.alive) {
      const t = Math.max(0, e.deathTimer / 0.25);
      ctx.globalAlpha = t;
      ctx.translate(cx, e.y + e.h);
      ctx.scale(1.45, 0.3);
      ctx.translate(-cx, -(e.y + e.h));
    }

    const flash = e.hitFlash > 0;

    if (e.type === 'slime') {
      const bounce = Math.abs(Math.sin(e.animTime)) * 3;
      const sx = 1 + Math.sin(e.animTime * 2) * 0.06;
      const sy = 1 - Math.sin(e.animTime * 2) * 0.06;
      ctx.translate(cx, e.y + e.h);
      ctx.scale(sx, sy);

      ctx.fillStyle = flash ? '#ffffff' : '#f2dfc1';
      this._roundRect(ctx, -11, -14 - bounce, 22, 14, 6);
      ctx.fill();

      ctx.fillStyle = flash ? '#ffffff' : theme.audioTheme === 2 ? '#b84dff' : '#e04f5f';
      ctx.beginPath();
      ctx.ellipse(0, -14 - bounce, 17, 13, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 250, 235, 0.85)';
      ctx.beginPath();
      ctx.arc(-7, -20 - bounce, 3, 0, Math.PI * 2);
      ctx.arc(5, -22 - bounce, 2.6, 0, Math.PI * 2);
      ctx.arc(10, -17 - bounce, 2, 0, Math.PI * 2);
      ctx.fill();

      const eyeOff = e.facing * 3;
      ctx.fillStyle = '#1b1a26';
      ctx.beginPath();
      ctx.arc(-4 + eyeOff, -9 - bounce, 2.2, 0, Math.PI * 2);
      ctx.arc(4 + eyeOff, -9 - bounce, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'wisp') {
      ctx.translate(cx, cy);
      const wingFlap = Math.sin(time * 26) * 0.45;
      const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 24);
      glow.addColorStop(0, 'rgba(255, 118, 200, 0.55)');
      glow.addColorStop(1, 'rgba(255, 118, 200, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(220, 250, 255, 0.78)';
      ctx.save();
      ctx.rotate(-0.4 + wingFlap);
      ctx.beginPath();
      ctx.ellipse(-9, -9, 9, 5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.rotate(0.4 - wingFlap);
      ctx.beginPath();
      ctx.ellipse(9, -9, 9, 5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = flash ? '#ffffff' : '#ff66b2';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();

      const eyeOff = e.facing * 3;
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(-3.5 + eyeOff, -1, 2.5, 0, Math.PI * 2);
      ctx.arc(3.5 + eyeOff, -1, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'owl') {
      // Cloud biome perched/hopping Sky-Owl
      const hop = Math.abs(Math.sin(e.animTime)) * 4;
      ctx.translate(cx, e.y + e.h - hop);
      ctx.scale(e.facing, 1);

      // Plump feathered body
      ctx.fillStyle = flash ? '#ffffff' : '#6c8ebf';
      ctx.beginPath();
      ctx.ellipse(0, -15, 14, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cream belly
      ctx.fillStyle = '#eef5ff';
      ctx.beginPath();
      ctx.ellipse(3, -12, 8, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Ear tufts
      ctx.fillStyle = '#4a6b9c';
      ctx.beginPath();
      ctx.moveTo(-9, -25);
      ctx.lineTo(-13, -34);
      ctx.lineTo(-3, -28);
      ctx.moveTo(6, -25);
      ctx.lineTo(11, -34);
      ctx.lineTo(2, -28);
      ctx.fill();
      // Eyes & golden beak
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(0, -19, 4, 0, Math.PI * 2);
      ctx.arc(7, -19, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#182233';
      ctx.beginPath();
      ctx.arc(1, -19, 2, 0, Math.PI * 2);
      ctx.arc(8, -19, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.moveTo(4, -16);
      ctx.lineTo(12, -14);
      ctx.lineTo(4, -12);
      ctx.closePath();
      ctx.fill();
    } else if (e.type === 'bird') {
      // Cloud biome flying Sky-Hawk
      ctx.translate(cx, cy);
      ctx.scale(e.facing, 1);
      const flap = Math.sin(time * 18) * 10;

      // Sweeping wings
      ctx.fillStyle = flash ? '#ffffff' : '#3a7bd5';
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.quadraticCurveTo(-12, -16 - flap, -22, -4 - flap * 0.6);
      ctx.quadraticCurveTo(-12, 4, -2, 2);
      ctx.fill();

      // Sleek body
      ctx.fillStyle = flash ? '#ffffff' : '#4fa3f7';
      ctx.beginPath();
      ctx.ellipse(2, 0, 14, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tail feathers
      ctx.fillStyle = '#285ea8';
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-20, -5);
      ctx.lineTo(-18, 4);
      ctx.closePath();
      ctx.fill();

      // Beak & fierce eye
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(14, -3);
      ctx.lineTo(23, 1);
      ctx.lineTo(14, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(9, -3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(10, -3, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'imp') {
      // Underground horned Lava Imp
      const bob = Math.abs(Math.sin(e.animTime)) * 3;
      ctx.translate(cx, e.y + e.h - bob);
      ctx.scale(e.facing, 1);

      // Pointed devil tail
      ctx.strokeStyle = '#c92a2a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.quadraticCurveTo(-20, -16, -18, -24);
      ctx.stroke();

      // Crimson body
      ctx.fillStyle = flash ? '#ffffff' : '#e03131';
      this._roundRect(ctx, -12, -24, 24, 22, 8);
      ctx.fill();

      // Curved horns
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.moveTo(-8, -23);
      ctx.lineTo(-13, -34);
      ctx.lineTo(-3, -24);
      ctx.moveTo(6, -23);
      ctx.lineTo(11, -34);
      ctx.lineTo(2, -24);
      ctx.fill();

      // Glowing eyes
      ctx.fillStyle = '#ffe866';
      ctx.beginPath();
      ctx.arc(0, -15, 2.8, 0, Math.PI * 2);
      ctx.arc(7, -15, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'devil') {
      // Underground flying Winged Fire-Devil
      ctx.translate(cx, cy);
      ctx.scale(e.facing, 1);
      const flap = Math.sin(time * 20) * 8;

      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      glow.addColorStop(0, 'rgba(255, 110, 40, 0.52)');
      glow.addColorStop(1, 'rgba(255, 60, 20, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      // Bat-demon wings
      ctx.fillStyle = flash ? '#ffffff' : '#7a1622';
      ctx.beginPath();
      ctx.moveTo(-2, -2);
      ctx.lineTo(-18, -14 - flap);
      ctx.lineTo(-14, 4 - flap * 0.4);
      ctx.closePath();
      ctx.fill();

      // Fiery demon body
      ctx.fillStyle = flash ? '#ffffff' : '#d93829';
      ctx.beginPath();
      ctx.arc(2, 0, 12, 0, Math.PI * 2);
      ctx.fill();

      // Horns
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(-3, -10);
      ctx.lineTo(-8, -20);
      ctx.lineTo(1, -11);
      ctx.moveTo(5, -10);
      ctx.lineTo(11, -20);
      ctx.lineTo(8, -10);
      ctx.fill();

      // Fiery eyes
      ctx.fillStyle = '#fff380';
      ctx.beginPath();
      ctx.arc(4, -2, 2.6, 0, Math.PI * 2);
      ctx.arc(10, -2, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'polarBear') {
      // Frozen Frontier Polar Bear
      const lumber = Math.abs(Math.sin(e.animTime)) * 2;
      ctx.translate(cx, e.y + e.h - lumber);
      ctx.scale(e.facing, 1);

      // Sturdy snowy body
      ctx.fillStyle = flash ? '#ffffff' : '#f1f7fc';
      this._roundRect(ctx, -20, -24, 34, 20, 9);
      ctx.fill();

      // Legs
      ctx.fillStyle = '#d4e6f5';
      this._roundRect(ctx, -17, -8, 8, 8, 3);
      ctx.fill();
      this._roundRect(ctx, 3, -8, 8, 8, 3);
      ctx.fill();

      // Bear head & rounded ears
      ctx.fillStyle = flash ? '#ffffff' : '#ffffff';
      ctx.beginPath();
      ctx.arc(14, -18, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(9, -27, 4, 0, Math.PI * 2);
      ctx.arc(17, -26, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Snout & eye
      ctx.fillStyle = '#1b263b';
      ctx.beginPath();
      ctx.arc(23, -17, 2.6, 0, Math.PI * 2);
      ctx.arc(16, -20, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'penguin' || e.type === 'skyPenguin') {
      // Frozen Frontier Penguin (ground waddler or scarf-gliding skyPenguin)
      const waddle = e.type === 'penguin' ? Math.sin(e.animTime) * 0.12 : Math.sin(time * 12) * 0.08;
      ctx.translate(cx, e.type === 'penguin' ? e.y + e.h : cy + 12);
      ctx.scale(e.facing, 1);
      ctx.rotate(waddle);

      if (e.type === 'skyPenguin') {
        // Little fluttering frost glider wings
        const flap = Math.sin(time * 22) * 7;
        ctx.fillStyle = 'rgba(145, 242, 255, 0.85)';
        ctx.beginPath();
        ctx.ellipse(-10, -18 - flap * 0.5, 11, 5, -0.35, 0, Math.PI * 2);
        ctx.ellipse(8, -18 + flap * 0.5, 11, 5, 0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      // Black penguin back
      ctx.fillStyle = flash ? '#ffffff' : '#1b263b';
      ctx.beginPath();
      ctx.ellipse(0, -14, 12, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // White belly
      ctx.fillStyle = '#f8fbff';
      ctx.beginPath();
      ctx.ellipse(3, -12, 7.5, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cozy crimson scarf
      ctx.fillStyle = '#ff5978';
      ctx.fillRect(-10, -21, 20, 4);

      // Orange beak & feet
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.moveTo(9, -22);
      ctx.lineTo(17, -20);
      ctx.lineTo(9, -18);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-6, -3, 6, 3);
      ctx.fillRect(2, -3, 6, 3);

      // Eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(6, -23, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(7, -23, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawPlayer(ctx, player, time) {
    if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) {
      return;
    }

    ctx.save();
    const footX = player.x + player.w * 0.5;
    const footY = player.y + player.h;

    ctx.translate(footX, footY);
    ctx.scale(player.facing * player.scaleX, player.scaleY);

    const runSwing = player.state === 'run' ? Math.sin(player.animTime) : 0;
    const idleBob = player.state === 'idle' ? Math.sin(time * 3.8) * 1.4 : 0;
    const charId = player.characterId || 'hero';

    if (player.grounded) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated boots/feet
    ctx.fillStyle = charId === 'orc' ? '#3d2817' : '#2d233a';
    const leftLegY = player.state === 'jump' ? -7 : -5 + Math.max(0, runSwing * 3.5);
    const rightLegY = player.state === 'jump' ? -4 : -5 + Math.max(0, -runSwing * 3.5);
    this._roundRect(ctx, -7 + runSwing * 4, leftLegY - 5, 6, 9, 3);
    ctx.fill();
    this._roundRect(ctx, 1 - runSwing * 4, rightLegY - 5, 6, 9, 3);
    ctx.fill();

    if (charId === 'wizard') {
      // Flowing starry wizard cloak
      ctx.fillStyle = '#472d9c';
      ctx.beginPath();
      ctx.moveTo(-12, -6 + idleBob);
      ctx.lineTo(-9, -25 + idleBob);
      ctx.lineTo(9, -25 + idleBob);
      ctx.lineTo(12, -6 + idleBob);
      ctx.closePath();
      ctx.fill();

      // Gold arcane trim
      ctx.fillStyle = '#ffd966';
      ctx.fillRect(-9, -14 + idleBob, 18, 3);

      // Head
      ctx.fillStyle = '#1b1d36';
      ctx.beginPath();
      ctx.arc(1, -28 + idleBob, 9.5, 0, Math.PI * 2);
      ctx.fill();

      // Glowing arcane eyes
      ctx.fillStyle = '#7ef9ff';
      ctx.beginPath();
      ctx.ellipse(1, -28 + idleBob, 1.8, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(6, -28 + idleBob, 1.8, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iconic pointed Wizard Hat
      ctx.fillStyle = '#331e7a';
      ctx.beginPath();
      ctx.ellipse(0, -34 + idleBob, 15, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-11, -35 + idleBob);
      ctx.lineTo(-3, -53 + idleBob);
      ctx.lineTo(10, -35 + idleBob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd966';
      ctx.fillRect(-9, -37 + idleBob, 18, 3);

      // Magic Staff held forward
      const castThrust = player.attackTimer > 0 ? 7 : 0;
      ctx.strokeStyle = '#8d5b34';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(8 + castThrust, -9 + idleBob);
      ctx.lineTo(12 + castThrust, -32 + idleBob);
      ctx.stroke();
      ctx.fillStyle = '#c88cff';
      ctx.beginPath();
      ctx.arc(12 + castThrust, -34 + idleBob, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (charId === 'orc') {
      // Broad Orc torso with leather armor
      ctx.fillStyle = '#4f9c46';
      this._roundRect(ctx, -12, -26 + idleBob, 24, 19, 6);
      ctx.fill();

      // Leather harness & belt
      ctx.fillStyle = '#6b3f24';
      ctx.fillRect(-11, -15 + idleBob, 22, 5);
      ctx.fillStyle = '#d4a359';
      ctx.fillRect(-3, -15 + idleBob, 6, 5);

      // Strong Orc head
      ctx.fillStyle = '#5eb852';
      ctx.beginPath();
      ctx.arc(1, -30 + idleBob, 11, 0, Math.PI * 2);
      ctx.fill();

      // Red warrior headband
      ctx.fillStyle = '#e04141';
      ctx.fillRect(-10, -37 + idleBob, 21, 4.5);

      // Fierce eyes & ivory tusks
      ctx.fillStyle = '#1d1d24';
      ctx.beginPath();
      ctx.arc(2, -30 + idleBob, 2, 0, Math.PI * 2);
      ctx.arc(8, -30 + idleBob, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffbe8';
      ctx.beginPath();
      ctx.moveTo(4, -22 + idleBob);
      ctx.lineTo(5.5, -26 + idleBob);
      ctx.lineTo(7, -22 + idleBob);
      ctx.moveTo(9, -22 + idleBob);
      ctx.lineTo(10.5, -26 + idleBob);
      ctx.lineTo(12, -22 + idleBob);
      ctx.fill();

      // Heavy spiked wooden club (resting or swinging)
      const swingProg = player.attackTimer > 0 ? 1 - player.attackTimer / player.attackDuration : 0;
      ctx.save();
      ctx.translate(8, -18 + idleBob);
      ctx.rotate(player.attackTimer > 0 ? -1.4 + swingProg * 2.5 : -0.45);
      ctx.fillStyle = '#7c4b27';
      ctx.beginPath();
      ctx.moveTo(-2, 2);
      ctx.lineTo(-4, -22);
      ctx.lineTo(6, -24);
      ctx.lineTo(3, 2);
      ctx.closePath();
      ctx.fill();
      // Club spikes
      ctx.fillStyle = '#d9e2ec';
      ctx.beginPath();
      ctx.arc(5, -18, 2.2, 0, Math.PI * 2);
      ctx.arc(-3, -15, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Hero (Forest Ranger)
      ctx.fillStyle = '#4ef5d6';
      const scarfWave = Math.sin(time * 9 + (player.state === 'run' ? 2 : 0)) * 3;
      ctx.beginPath();
      ctx.moveTo(-6, -21 + idleBob);
      ctx.quadraticCurveTo(-16, -20 + scarfWave, -21, -13 + scarfWave);
      ctx.quadraticCurveTo(-14, -12 + scarfWave, -6, -15 + idleBob);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#287a6b';
      ctx.beginPath();
      ctx.moveTo(-10, -7 + idleBob);
      ctx.lineTo(-8, -24 + idleBob);
      ctx.lineTo(8, -24 + idleBob);
      ctx.lineTo(10, -7 + idleBob);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffd966';
      ctx.fillRect(-8, -14 + idleBob, 16, 3);

      ctx.fillStyle = '#1f5e58';
      ctx.beginPath();
      ctx.arc(0, -28 + idleBob, 11.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-8, -33 + idleBob);
      ctx.lineTo(-16, -27 + idleBob);
      ctx.lineTo(-7, -23 + idleBob);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#162534';
      ctx.beginPath();
      ctx.arc(3, -27 + idleBob, 7.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.ellipse(2, -27.5 + idleBob, 1.8, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(7, -27.5 + idleBob, 1.8, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#7bf296';
      ctx.beginPath();
      ctx.ellipse(-2, -39 + idleBob, 5, 2.5, -0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Melee Attack Slash / Smash Arc Visual
    if (player.attackTimer > 0 && (charId === 'hero' || charId === 'orc')) {
      const t = player.attackTimer / player.attackDuration;
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.4);
      if (charId === 'hero') {
        // Crisp glowing emerald sword crescent
        ctx.strokeStyle = '#7ef9ff';
        ctx.lineWidth = 7 * t + 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(10, -19, 34, -1.15, 1.05);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3 * t + 1;
        ctx.beginPath();
        ctx.arc(12, -19, 34, -1.0, 0.9);
        ctx.stroke();
      } else {
        // Wide golden-orange club shockwave arc
        ctx.strokeStyle = '#ffad4f';
        ctx.lineWidth = 11 * t + 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(12, -22, 44, -1.35, 1.2);
        ctx.stroke();

        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 4 * t + 1;
        ctx.beginPath();
        ctx.arc(14, -22, 44, -1.1, 1.0);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  _drawForegroundAtmosphere(ctx, theme, camX, time) {
    const biome = theme.biome || 'forest';

    ctx.save();
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      let mx;
      let my;
      if (biome === 'frozen') {
        // Gently drifting snowfall
        mx = (((m.x - camX * m.depth + Math.sin(time * 1.2 + m.phase) * 28) % (VIEW_WIDTH + 60)) + (VIEW_WIDTH + 60)) % (VIEW_WIDTH + 60) - 30;
        my = ((m.y + time * m.speedY * 2.2) % (VIEW_HEIGHT + 20)) - 10;
      } else if (biome === 'underground') {
        // Rising glowing embers
        mx = (((m.x - camX * m.depth + Math.sin(time * 2 + m.phase) * 20) % (VIEW_WIDTH + 60)) + (VIEW_WIDTH + 60)) % (VIEW_WIDTH + 60) - 30;
        my = (((m.y - time * m.speedY * 2.1) % (VIEW_HEIGHT + 20)) + (VIEW_HEIGHT + 20)) % (VIEW_HEIGHT + 20) - 10;
      } else {
        mx = (((m.x - camX * m.depth + time * m.speedX) % (VIEW_WIDTH + 60)) + (VIEW_WIDTH + 60)) % (VIEW_WIDTH + 60) - 30;
        my = (m.y + Math.sin(time * 1.4 + m.phase) * 22 + VIEW_HEIGHT) % VIEW_HEIGHT;
      }
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.1 + m.phase));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = theme.moteColor;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (biome === 'forest') {
      ctx.save();
      ctx.fillStyle = 'rgba(7, 24, 24, 0.32)';
      const offset = (camX * 1.15) % 420;
      for (let fx = -offset - 80; fx < VIEW_WIDTH + 160; fx += 420) {
        ctx.beginPath();
        ctx.moveTo(fx, VIEW_HEIGHT);
        ctx.quadraticCurveTo(fx + 22, VIEW_HEIGHT - 55, fx + 54, VIEW_HEIGHT - 24);
        ctx.quadraticCurveTo(fx + 30, VIEW_HEIGHT - 12, fx + 18, VIEW_HEIGHT);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
}
