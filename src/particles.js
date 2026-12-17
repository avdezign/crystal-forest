export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.floatingTexts = [];
  }

  clear() {
    this.particles.length = 0;
    this.floatingTexts.length = 0;
  }

  spawnBurst(x, y, options = {}) {
    const {
      count = 12,
      colors = ['#7ef9ff', '#ffffff', '#ffd86b'],
      minSpeed = 40,
      maxSpeed = 190,
      minSize = 2.5,
      maxSize = 5.5,
      life = 0.55,
      gravity = 240,
      shape = 'circle',
      spread = Math.PI * 2,
      baseAngle = 0,
    } = options;

    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * spread;
      const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: minSize + Math.random() * (maxSize - minSize),
        color: colors[i % colors.length],
        life: life * (0.7 + Math.random() * 0.5),
        maxLife: life,
        gravity,
        shape,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 9,
      });
    }
  }

  spawnDust(x, y, count = 6) {
    this.spawnBurst(x, y, {
      count,
      colors: ['rgba(235, 250, 235, 0.85)', 'rgba(186, 224, 194, 0.75)'],
      minSpeed: 22,
      maxSpeed: 88,
      minSize: 3,
      maxSize: 6.5,
      life: 0.36,
      gravity: -35,
      spread: Math.PI * 0.9,
      baseAngle: -Math.PI * 0.5,
    });
  }

  spawnFloatingText(x, y, text, color = '#fff4a3') {
    this.floatingTexts.push({
      x,
      y,
      vy: -48,
      text,
      color,
      life: 1.15,
      maxLife: 1.15,
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.rotSpeed * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.96;
    }
  }

  render(ctx) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      const s = p.size * (0.45 + 0.55 * alpha);
      if (p.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.3);
        ctx.lineTo(s * 0.9, 0);
        ctx.lineTo(0, s * 1.3);
        ctx.lineTo(-s * 0.9, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'star') {
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * s * 1.5, Math.sin(a) * s * 1.5);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * s * 0.5, Math.sin(a + Math.PI / 4) * s * 0.5);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (let i = 0; i < this.floatingTexts.length; i++) {
      const t = this.floatingTexts[i];
      const alpha = Math.max(0, Math.min(1, t.life / (t.maxLife * 0.45)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 16px "Avenir Next", "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 18, 28, 0.85)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }
}
