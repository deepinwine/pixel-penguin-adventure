/**
 * 像素企鹅 - 主角精灵（支持皮肤系统）
 *
 * 坐标系：x/y 是世界像素坐标（非 tile 坐标）
 * 渲染时需 -camera.x/y 偏移
 */

const { TILE_PX, PIXEL_SCALE } = require('../core/Level');

// 皮肤定义
const SKINS = {
  default: { name: '默认企鹅', cost: 0, desc: '经典黑白配色' },
  gold: { name: '金色企鹅', cost: 50, desc: '闪闪发光的金色企鹅', bodyColor: '#FFD700', bellyColor: '#FFF8DC' },
  red_scarf: { name: '红色围巾企鹅', cost: 100, desc: '戴红围巾的时髦企鹅', scarf: true },
  robot: { name: '机器人企鹅', cost: 200, desc: '金属质感，带天线', bodyColor: '#808080', bellyColor: '#C0C0C0', antenna: true },
};

class Penguin {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.width = 16;
    this.height = 20;

    this.vx = 0;
    this.vy = 0;
    this.speed = 150;
    this.jumpForce = -350;
    this.gravity = 800;
    this.grounded = false;
    this.facing = 1;

    this.state = 'idle';
    this.stateTimer = 0;
    this.health = 5;
    this.maxHealth = 5;
    this.temperature = 100;
    this.maxTemp = 100;
    this.invulnerable = 0;

    this.canDoubleJump = true;
    this.hasDoubleJumped = false;
    this.canFreeze = true;
    this.freezeCooldown = 0;
    this.canSlide = true;

    this.animFrame = 0;
    this.animTimer = 0;
    this.walkCycle = 0;

    // 皮肤
    this.skin = 'default';

    // 统计（供成就系统读取）
    this.doubleJumpCount = 0;
  }

  setSkin(skinId) {
    if (SKINS[skinId]) {
      this.skin = skinId;
    }
  }

  update(dt, input, level) {
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (this.freezeCooldown > 0) this.freezeCooldown -= dt;

    if (input.keys.left) { this.vx = -this.speed; this.facing = -1; }
    else if (input.keys.right) { this.vx = this.speed; this.facing = 1; }
    else { this.vx *= 0.7; }

    if (level && level.isOnIce(this.x + this.width * PIXEL_SCALE / 2, this.y + this.height * PIXEL_SCALE))
      this.vx *= 0.97;

    if (Math.abs(this.vx) < 2) this.vx = 0;

    if (input.keys.jump) {
      if (this.grounded) {
        this.vy = this.jumpForce;
        this.grounded = false;
        this.hasDoubleJumped = false;
      } else if (this.canDoubleJump && !this.hasDoubleJumped) {
        this.vy = this.jumpForce * 0.8;
        this.hasDoubleJumped = true;
        this.doubleJumpCount++;
      }
      input.keys.jump = false;
    }

    if (input.keys.attack && this.canFreeze && this.freezeCooldown <= 0) {
      this.state = 'attack';
      this.stateTimer = 0.3;
      this.freezeCooldown = 2.0;
      input.keys.attack = false;
    }

    this.vy += this.gravity * dt;
    if (this.vy > 500) this.vy = 500;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.animTimer += dt;
    if (this.animTimer >= 0.1) { this.animTimer = 0; this.animFrame = (this.animFrame + 1) % 4; }

    if (this.stateTimer > 0) { this.stateTimer -= dt; }
    else if (!this.grounded && this.vy < 0) { this.state = 'jump'; }
    else if (!this.grounded) { this.state = 'fall'; }
    else if (Math.abs(this.vx) > 5) { this.state = 'walk'; this.walkCycle += dt; }
    else { this.state = 'idle'; }
  }

  render(ctx, camera) {
    const S = PIXEL_SCALE;
    const sx = this.x - camera.x;
    const sy = this.y - camera.y;
    const skinDef = SKINS[this.skin] || SKINS.default;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (this.invulnerable > 0 && Math.floor(this.invulnerable * 8) % 2 === 0)
      ctx.globalAlpha = 0.35;

    if (this.facing === -1) {
      ctx.translate(sx + this.width * S, 0);
      ctx.scale(-1, 1);
      ctx.translate(-sx, 0);
    }

    let scaleX = 1, scaleY = 1;
    if (this.state === 'jump') { scaleX = 0.85; scaleY = 1.2; }
    else if (this.state === 'fall') { scaleX = 1.15; scaleY = 0.85; }

    const cx = sx + this.width * S / 2;
    const cy = sy + this.height * S / 2;
    if (scaleX !== 1 || scaleY !== 1) {
      ctx.translate(cx, cy); ctx.scale(scaleX, scaleY); ctx.translate(-cx, -cy);
    }

    const walkBob = (this.state === 'walk') ? Math.sin(this.walkCycle * 10) * S : 0;

    const BLACK = skinDef.bodyColor || '#1A1A2E';
    const WHITE = skinDef.bellyColor || '#FFFFFF';
    const ORANGE = '#FF9F43';

    // 头部
    ctx.fillStyle = BLACK;
    ctx.fillRect(sx + 2*S, sy, 12*S, S);
    ctx.fillRect(sx + S, sy + S, 14*S, S);
    ctx.fillRect(sx + S, sy + 2*S, 3*S, 2*S);
    ctx.fillRect(sx + 12*S, sy + 2*S, 3*S, 2*S);
    ctx.fillRect(sx + 3*S, sy + 4*S, 10*S, 2*S);

    // 天线（机器人皮肤）
    if (skinDef.antenna) {
      ctx.fillStyle = '#C0C0C0';
      ctx.fillRect(sx + 8*S, sy - 3*S, S, 3*S);
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(sx + 8*S - S, sy - 4*S, 3*S, 2*S);
    }

    // 眼睛
    ctx.fillStyle = WHITE;
    ctx.fillRect(sx + 4*S, sy + 2*S, 3*S, 2*S);
    ctx.fillRect(sx + 9*S, sy + 2*S, 3*S, 2*S);
    ctx.fillStyle = '#1A1A2E';
    ctx.fillRect(sx + 6*S, sy + 2*S, S, S);
    ctx.fillRect(sx + 10*S, sy + 2*S, S, S);

    // 嘴
    ctx.fillStyle = ORANGE;
    ctx.fillRect(sx + 6*S, sy + 4*S, 4*S, S);

    // 身体
    ctx.fillStyle = BLACK;
    ctx.fillRect(sx + 2*S, sy + 6*S, S, 6*S);
    ctx.fillRect(sx + 13*S, sy + 6*S, S, 6*S);

    // 白色肚子
    ctx.fillStyle = WHITE;
    ctx.fillRect(sx + 3*S, sy + 6*S, 10*S, 6*S);

    // 围巾（红色围巾皮肤）
    if (skinDef.scarf) {
      ctx.fillStyle = '#FF4444';
      ctx.fillRect(sx + 2*S, sy + 5*S, 14*S, 2*S);
      ctx.fillRect(sx + 12*S, sy + 5*S, 2*S, 6*S);
    }

    // 翅膀
    ctx.fillStyle = BLACK;
    const wingOff = Math.sin((this.state === 'walk' ? this.walkCycle : 0) * 8) * S;
    ctx.fillRect(sx, sy + 6*S + wingOff, 2*S, 4*S);
    ctx.fillRect(sx + 14*S, sy + 6*S - wingOff, 2*S, 4*S);

    // 脚
    ctx.fillStyle = ORANGE;
    ctx.fillRect(sx + 4*S, sy + 12*S + walkBob, 3*S, 2*S);
    ctx.fillRect(sx + 9*S, sy + 12*S - walkBob, 3*S, 2*S);

    ctx.restore();
  }

  hurt(damage) {
    if (this.invulnerable > 0) return false;
    this.health -= (damage || 1);
    this.invulnerable = 1.5;
    this.vy = -200;
    return this.health <= 0;
  }

  getFreezeProjectile() {
    if (this.state === 'attack' && this.stateTimer > 0) {
      return {
        x: this.x + (this.facing === 1 ? this.width * PIXEL_SCALE : -12),
        y: this.y + 8,
        vx: this.facing * 350,
        vy: 0,
        width: 6, height: 6, lifetime: 0.8
      };
    }
    return null;
  }
}

module.exports = { Penguin, SKINS };
