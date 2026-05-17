/**
 * 特效系统 - 飘字、屏幕闪烁、粒子、死亡雪花、成就横幅
 */

const PIXEL_SCALE = 2;

class Effects {
  constructor() {
    this.floatTexts = [];
    this.screenFlash = 0;
    this.flashColor = '#FFF';
    this.particles = [];
    this.snowBursts = [];
    this.coinSparks = [];
    // 成就横幅（简单在这里管理）
    this.achievementBanners = [];

    // Boss相关
    this.bossParticles = [];
    this.rainbowParticles = [];
    this.victoryActive = false;
    this.victoryTimer = 0;
  }

  update(dt) {
    // 飘字
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const t = this.floatTexts[i];
      t.life -= dt;
      t.y -= 40 * dt;
      if (t.life <= 0) this.floatTexts.splice(i, 1);
    }

    // 屏幕闪烁
    if (this.screenFlash > 0) this.screenFlash -= dt * 3;

    // 通用粒子
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 200 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // 雪花爆散
    for (let i = this.snowBursts.length - 1; i >= 0; i--) {
      const s = this.snowBursts[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 100 * dt;
      s.life -= dt;
      s.rotation += s.rotSpeed * dt;
      if (s.life <= 0) this.snowBursts.splice(i, 1);
    }

    // 金币闪光
    for (let i = this.coinSparks.length - 1; i >= 0; i--) {
      const s = this.coinSparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 150 * dt;
      s.life -= dt;
      if (s.life <= 0) this.coinSparks.splice(i, 1);
    }

    // 成就横幅衰减
    for (let i = this.achievementBanners.length - 1; i >= 0; i--) {
      const b = this.achievementBanners[i];
      b.life -= dt;
      // 动画：0-0.3 fade in, 0.3-2.5 stay, 2.5-3.0 fade out
      if (b.life <= 0) this.achievementBanners.splice(i, 1);
    }

    // Boss粒子
    for (let i = this.bossParticles.length - 1; i >= 0; i--) {
      const p = this.bossParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.bossParticles.splice(i, 1);
    }

    // 胜利彩虹粒子
    if (this.victoryActive) {
      this.victoryTimer += dt;
      for (let i = this.rainbowParticles.length - 1; i >= 0; i--) {
        const p = this.rainbowParticles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 30 * dt;
        p.life -= dt;
        if (p.life <= 0) this.rainbowParticles.splice(i, 1);
      }
    }
  }

  addFloatText(x, y, text, color) {
    this.floatTexts.push({ x, y, text: text || '+1', color: color || '#FF9F43', life: 1.5, alpha: 1 });
  }

  flashScreen(color) {
    this.screenFlash = 1;
    this.flashColor = color || '#FFF';
  }

  emitParticles(x, y, count, color, baseSpeed, life) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = baseSpeed + Math.random() * baseSpeed * 0.5;
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 100,
        size: 2 + Math.random() * 3, color: color || '#FFF',
        life: life + Math.random() * 0.3, maxLife: life + 0.3
      });
    }
  }

  emitSnowBurst(x, y, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 200;
      this.snowBursts.push({
        x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 150,
        size: 2 + Math.random() * 5,
        life: 2 + Math.random() * 1.5,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 4
      });
    }
  }

  emitCoinSparks(x, y) {
    for (let i = 0; i < 10; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 60;
      this.coinSparks.push({
        x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 50,
        size: 1 + Math.random() * 2,
        life: 0.6 + Math.random() * 0.4,
        color: i % 3 === 0 ? '#FFF' : '#FFD700'
      });
    }
  }

  addAchievementBanner(achievement) {
    // 最多显示1个，新来的加入队列
    this.achievementBanners.push({
      achievement,
      life: 3.0, // 总生命
      yOffset: -60
    });
    // 如果超过1个，只保留最新的
    if (this.achievementBanners.length > 1) {
      this.achievementBanners.shift();
    }
  }

  emitBossParticles(x, y, color) {
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 100;
      this.bossParticles.push({
        x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 80,
        size: 2 + Math.random() * 4,
        color, life: 0.8 + Math.random() * 0.5
      });
    }
  }

  startVictory(canvasW, canvasH) {
    this.victoryActive = true;
    this.victoryTimer = 0;
    // 初始爆发
    const colors = ['#FF0000', '#FF7F00', '#FFFF00', '#00FF00', '#0000FF', '#4B0082', '#9400D3'];
    for (let i = 0; i < 60; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 250;
      this.rainbowParticles.push({
        x: canvasW / 2 + (Math.random() - 0.5) * 200,
        y: canvasH / 2 + (Math.random() - 0.5) * 100,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 200,
        size: 3 + Math.random() * 6, life: 3 + Math.random() * 3,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }

  // 持续生成胜利粒子
  spawnVictoryParticle(canvasW, canvasH) {
    if (!this.victoryActive) return;
    const colors = ['#FF0000', '#FF7F00', '#FFFF00', '#00FF00', '#0000FF', '#4B0082', '#9400D3'];
    this.rainbowParticles.push({
      x: Math.random() * canvasW,
      y: canvasH + 10,
      vx: (Math.random() - 0.5) * 60, vy: -100 - Math.random() * 200,
      size: 2 + Math.random() * 5, life: 2 + Math.random() * 2,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }

  stopVictory() {
    this.victoryActive = false;
  }

  render(ctx, camera, canvasW, canvasH) {
    // 屏幕闪烁
    if (this.screenFlash > 0) {
      ctx.save(); ctx.globalAlpha = this.screenFlash * 0.3;
      ctx.fillStyle = this.flashColor; ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.restore();
    }

    // 飘字
    for (const t of this.floatTexts) {
      const alpha = Math.min(1, t.life * 2);
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = t.color;
      ctx.font = `bold ${14 * PIXEL_SCALE}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(t.text, t.x - camera.x, t.y - camera.y);
      ctx.restore();
    }

    // 通用粒子
    for (const p of this.particles) {
      const alpha = Math.min(1, p.life / p.maxLife * 2);
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - camera.x, p.y - camera.y, p.size, p.size);
      ctx.restore();
    }

    // 雪花爆散
    for (const s of this.snowBursts) {
      const alpha = Math.min(1, s.life * 2);
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.translate(s.x - camera.x, s.y - camera.y);
      ctx.rotate(s.rotation);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-s.size / 2, -s.size / 2, s.size, s.size);
      ctx.restore();
    }

    // 金币闪光
    for (const s of this.coinSparks) {
      const alpha = Math.min(1, s.life * 2);
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - camera.x, s.y - camera.y, s.size, s.size);
      ctx.restore();
    }

    // Boss粒子
    for (const p of this.bossParticles) {
      const alpha = Math.min(1, p.life * 2);
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - camera.x, p.y - camera.y, p.size, p.size);
      ctx.restore();
    }

    // 成就横幅
    for (const b of this.achievementBanners) {
      this._renderAchievementBanner(ctx, b, canvasW);
    }

    // 胜利彩虹粒子
    if (this.victoryActive) {
      for (const p of this.rainbowParticles) {
        const alpha = Math.min(1, p.life * 0.5);
        ctx.save(); ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
        ctx.restore();
      }
    }
  }

  _renderAchievementBanner(ctx, banner, canvasW) {
    const t = 3.0 - banner.life; // 0->3
    let alpha, by = 60;

    if (t < 0.3) {
      alpha = t / 0.3;
      by = 10 + (60 - 10) * alpha;
    } else if (t < 2.5) {
      alpha = 1;
      by = 60;
    } else {
      alpha = 1 - (t - 2.5) / 0.5;
      by = 60;
    }

    if (alpha <= 0) return;

    const bw = 280, bh = 52, bx = canvasW / 2 - bw / 2;
    ctx.save(); ctx.globalAlpha = alpha;

    // 背景
    ctx.fillStyle = 'rgba(26,26,94,0.95)';
    ctx.beginPath(); roundRectPath(ctx, bx, by, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = '#FFD700'; ctx.lineWidth = 2; ctx.stroke();

    // 图标
    ctx.fillStyle = '#FFF'; ctx.font = '22px monospace'; ctx.textAlign = 'left';
    ctx.fillText(banner.achievement.icon, bx + 12, by + 32);

    // 标签
    ctx.fillStyle = '#FFD700'; ctx.font = 'bold 10px monospace';
    ctx.fillText('成就解锁！', bx + 46, by + 18);

    // 名称
    ctx.fillStyle = '#FFF'; ctx.font = 'bold 14px monospace';
    ctx.fillText(banner.achievement.name, bx + 46, by + 36);

    // 描述
    ctx.fillStyle = '#B8D4E3'; ctx.font = '10px monospace'; ctx.textAlign = 'right';
    ctx.fillText(banner.achievement.desc, bx + bw - 10, by + 24);

    ctx.restore();
  }

  clear() {
    this.floatTexts = [];
    this.particles = [];
    this.snowBursts = [];
    this.coinSparks = [];
    this.bossParticles = [];
    this.achievementBanners = [];
    this.screenFlash = 0;
    this.victoryActive = false;
    this.rainbowParticles = [];
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

module.exports = { Effects };
