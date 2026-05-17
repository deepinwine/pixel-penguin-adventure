/**
 * 敌人系统 - 冰螃蟹等
 * 使用纯像素绘制，Tile坐标表示
 */

const { TILE_PX, PIXEL_SCALE } = require('../core/Level');

class Enemy {
  constructor(x, y, name) {
    // 存储为tile坐标
    this.x = x;
    this.y = y;
    this.name = name || 'ice_crab';

    // 世界坐标（运行时使用）
    this.worldX = x * TILE_PX;
    this.worldY = y * TILE_PX;
    this.width = 16;
    this.height = 14;
    this.pixelW = this.width * PIXEL_SCALE;   // 32
    this.pixelH = this.height * PIXEL_SCALE;   // 28

    // 物理
    this.vx = 0;
    this.vy = 0;
    this.speed = 60;       // 巡逻速度
    this.gravity = 800;

    // AI
    this.direction = 1;    // 1=右, -1=左
    this.patrolTimer = 0;
    this.turnCooldown = 0;

    // 状态
    this.alive = true;
    this.frozen = 0;        // 冰冻剩余时间
    this.frozenTimer = 0;
    this.flickerTimer = 0;

    // 动画
    this.animFrame = 0;
    this.animTimer = 0;
    this.deadTimer = 0;
  }

  update(dt, level) {
    if (!this.alive) {
      this.deadTimer += dt;
      return;
    }

    // 冻住状态
    if (this.frozen > 0) {
      this.frozen -= dt;
      this.flickerTimer += dt;
      this.vx = 0;
      this.vy += this.gravity * dt;
      if (this.vy > 400) this.vy = 400;
      this.worldY += this.vy * dt;

      // 冻结状态下依然做地面碰撞
      this._checkGround(level);
      return;
    }

    // === AI: 巡逻 ===
    this.vx = this.direction * this.speed;

    // 每隔一段时间随机转向
    this.patrolTimer += dt;
    if (this.patrolTimer > 2.0 + Math.random() * 1.5) {
      this.patrolTimer = 0;
      this.direction *= -1;
    }

    // 重力
    this.vy += this.gravity * dt;
    if (this.vy > 450) this.vy = 450;

    this.worldX += this.vx * dt;
    this.worldY += this.vy * dt;

    // 地面碰撞
    this._checkGround(level);

    // 墙碰撞：前方有实心砖就转向
    const frontX = this.worldX + (this.direction > 0 ? this.pixelW : -4);
    const frontTx = Math.floor(frontX / TILE_PX);
    const frontTy = Math.floor((this.worldY + this.pixelH - 4) / TILE_PX);

    if (level && level.isSolid(frontTx, frontTy)) {
      this.direction *= -1;
      this.patrolTimer = 0;
    }

    // 边缘检测：前方脚下为空则转向（防止掉下平台）
    const edgeX = this.worldX + (this.direction > 0 ? this.pixelW + 4 : -8);
    const edgeTx = Math.floor(edgeX / TILE_PX);
    const edgeTy = Math.floor((this.worldY + this.pixelH + 4) / TILE_PX);

    if (level && !level.isSolid(edgeTx, edgeTy)) {
      this.direction *= -1;
      this.patrolTimer = 0;
    }

    // 动画
    this.animTimer += dt;
    if (this.animTimer > 0.2) {
      this.animTimer = 0;
      this.animFrame = (this.animFrame + 1) % 4;
    }
  }

  _checkGround(level) {
    if (!level) return;
    const botY = this.worldY + this.pixelH;
    const botTx = Math.floor((this.worldX + 4) / TILE_PX);
    const botTx2 = Math.floor((this.worldX + this.pixelW - 4) / TILE_PX);
    const botTy = Math.floor(botY / TILE_PX);

    if (level.isSolid(botTx, botTy) || level.isSolid(botTx2, botTy)) {
      this.worldY = botTy * TILE_PX - this.pixelH;
      this.vy = 0;
    }
  }

  freeze(duration) {
    this.frozen = duration || 3.0;
    this.vx = 0;
    this.vy = -80; // 小小击退
    console.log('[音效] 冰冻命中！敌人被冻住！');
  }

  kill() {
    this.alive = false;
    console.log('[音效] 敌人被击败！');
    return this;
  }

  getBounds() {
    return {
      x: this.worldX,
      y: this.worldY,
      w: this.pixelW,
      h: this.pixelH
    };
  }

  render(ctx, camera) {
    const S = PIXEL_SCALE;
    const sx = this.worldX - camera.x;
    const sy = this.worldY - camera.y;

    if (!this.alive) {
      // 死亡动画：缩小消失
      const alpha = Math.max(0, 1 - this.deadTimer * 2);
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const sz = 1 - this.deadTimer;
      ctx.translate(sx + this.pixelW / 2, sy + this.pixelH / 2);
      ctx.scale(sz, sz);
      ctx.translate(-(sx + this.pixelW / 2), -(sy + this.pixelH / 2));
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // 冰冻闪烁
    if (this.frozen > 0 && Math.floor(this.flickerTimer * 8) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    // 翻转方向
    if (this.direction === -1) {
      ctx.translate(sx + this.pixelW, 0);
      ctx.scale(-1, 1);
      ctx.translate(-sx, 0);
    }

    // 行走动画：上下颠簸
    const bobOff = this.alive ? Math.sin(this.animFrame * Math.PI / 2) * 1.5 * S : 0;

    if (this.name === 'ice_crab') {
      this._drawIceCrab(ctx, sx, sy + bobOff, S);
    }

    // 冰冻效果
    if (this.frozen > 0) {
      ctx.fillStyle = 'rgba(107,206,255,0.35)';
      ctx.fillRect(sx - 2, sy - 2, this.pixelW + 4, this.pixelH + 4);
      // 冰晶覆盖
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(sx + 4, sy, 4, 2);
      ctx.fillRect(sx + 8, sy + 2, 4, 2);
      const remaining = Math.ceil(this.frozen);
      ctx.fillStyle = '#FFF';
      ctx.font = `${8 * S}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(`❄${remaining}`, sx + this.pixelW / 2, sy - 6);
    }

    ctx.restore();
  }

  _drawIceCrab(ctx, sx, sy, S) {
    const BODY_BLUE = '#4A90D9';
    const SHELL_DARK = '#2E5A7C';
    const CLAW_COLOR = '#6BCEFF';
    const EYE_WHITE = '#FFFFFF';
    const EYE_BLACK = '#1A1A2E';
    const LEG_COLOR = '#3A7BC8';

    // 身体（壳）
    ctx.fillStyle = BODY_BLUE;
    ctx.fillRect(sx + 2*S, sy + 3*S, 12*S, 8*S);
    // 壳的高光
    ctx.fillStyle = SHELL_DARK;
    ctx.fillRect(sx + 4*S, sy + 3*S, 8*S, 2*S);
    // 壳花纹
    ctx.fillStyle = CLAW_COLOR;
    ctx.fillRect(sx + 6*S, sy + 5*S, 4*S, S);
    ctx.fillRect(sx + 5*S, sy + 7*S, 6*S, S);

    // 钳子（左右各一个）
    ctx.fillStyle = CLAW_COLOR;
    ctx.fillRect(sx, sy + 2*S, 3*S, 2*S);       // 左钳基
    ctx.fillRect(sx, sy + 4*S, 2*S, 3*S);       // 左钳
    ctx.fillRect(sx + 13*S, sy + 2*S, 3*S, 2*S); // 右钳基
    ctx.fillRect(sx + 14*S, sy + 4*S, 2*S, 3*S); // 右钳

    // 眼睛（突出来）
    ctx.fillStyle = EYE_WHITE;
    ctx.fillRect(sx + 3*S, sy, 4*S, 4*S);
    ctx.fillRect(sx + 9*S, sy, 4*S, 4*S);
    ctx.fillStyle = EYE_BLACK;
    ctx.fillRect(sx + 5*S, sy + S, 2*S, 2*S);
    ctx.fillRect(sx + 10*S, sy + S, 2*S, 2*S);

    // 腿（底部6条）
    ctx.fillStyle = LEG_COLOR;
    for (let i = 0; i < 3; i++) {
      const legPhase = Math.sin(this.animFrame * Math.PI / 2 + i * 1.2) * S;
      ctx.fillRect(sx + 3*S + i * 3*S, sy + 11*S + legPhase, 2*S, 3*S);
      ctx.fillRect(sx + 4*S + i * 3*S, sy + 8*S - legPhase, 3*S, 3*S);
    }

    // 背刺
    ctx.fillStyle = SHELL_DARK;
    ctx.fillRect(sx + 4*S, sy + 3*S, 2*S, -S);
    ctx.fillRect(sx + 8*S, sy + 3*S, 2*S, -S);
  }
}

module.exports = { Enemy };
