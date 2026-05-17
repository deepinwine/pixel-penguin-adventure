/**
 * NPC系统 - 对话和交互
 */

const { TILE_PX, PIXEL_SCALE } = require('../core/Level');

class NPC {
  constructor(x, y, name, dialogue) {
    this.x = x;
    this.y = y;
    this.worldX = x * TILE_PX;
    this.worldY = y * TILE_PX;
    this.name = name;
    this.dialogue = dialogue || '';
    this.dialogueLines = Array.isArray(dialogue) ? dialogue : [dialogue];
    this.currentLine = 0;

    // 对话状态
    this.showDialogue = false;
    this.dialogueCharIndex = 0;  // 逐字显示
    this.dialogueTimer = 0;
    this.charsPerSecond = 30;

    // 交互范围
    this.radius = 80; // 企鹅接近此距离触发对话

    // 动画
    this.bobTimer = 0;
  }

  getDisplayName() {
    const names = {
      'old_penguin': '老企鹅爷爷 🐧',
      'seal_merchant': '海豹商人 🦭',
      'arctic_fox': '北极狐学者 🦊',
      'baby_penguin': '企鹅宝宝 🐣',
      'snowman': '神秘雪人 ⛄',
    };
    return names[this.name] || this.name;
  }

  getBounds() {
    return {
      x: this.worldX,
      y: this.worldY - 20,
      w: TILE_PX,
      h: TILE_PX + 20
    };
  }

  isNear(worldX, worldY) {
    const dx = this.worldX + TILE_PX / 2 - worldX;
    const dy = this.worldY - worldY;
    return Math.sqrt(dx * dx + dy * dy) < this.radius;
  }

  update(dt, penguinWorldX, penguinWorldY) {
    this.bobTimer += dt;

    // 检查企鹅是否靠近
    const near = this.isNear(penguinWorldX, penguinWorldY);

    if (near && !this.showDialogue) {
      this.showDialogue = true;
      this.dialogueCharIndex = 0;
      this.dialogueTimer = 0;
      this.currentLine = 0;
    } else if (!near && this.showDialogue) {
      this.showDialogue = false;
      this.dialogueCharIndex = 0;
    }

    // 逐字显示
    if (this.showDialogue) {
      const fullText = this.dialogueLines[this.currentLine] || '';
      if (this.dialogueCharIndex < fullText.length) {
        this.dialogueTimer += dt;
        while (this.dialogueTimer >= 1 / this.charsPerSecond && this.dialogueCharIndex < fullText.length) {
          this.dialogueCharIndex++;
          this.dialogueTimer -= 1 / this.charsPerSecond;
        }
      }
    }
  }

  getVisibleText() {
    if (!this.showDialogue) return '';
    const fullText = this.dialogueLines[this.currentLine] || '';
    return fullText.substring(0, this.dialogueCharIndex);
  }

  isTextComplete() {
    const fullText = this.dialogueLines[this.currentLine] || '';
    return this.dialogueCharIndex >= fullText.length;
  }

  advanceLine() {
    if (this.currentLine < this.dialogueLines.length - 1) {
      this.currentLine++;
      this.dialogueCharIndex = 0;
      this.dialogueTimer = 0;
      return true;
    }
    return false;
  }

  render(ctx, camera) {
    const S = PIXEL_SCALE;
    const sx = this.worldX - camera.x;
    const sy = this.worldY - camera.y;
    const bob = Math.sin(this.bobTimer * 2.5) * 3;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // 不同类型NPC
    if (this.name === 'old_penguin') {
      this._drawOldPenguin(ctx, sx, sy + bob, S);
    } else if (this.name === 'seal_merchant') {
      this._drawSeal(ctx, sx, sy + bob, S);
    } else if (this.name === 'arctic_fox') {
      this._drawFox(ctx, sx, sy + bob, S);
    } else if (this.name === 'baby_penguin') {
      this._drawBabyPenguin(ctx, sx, sy + bob, S);
    } else {
      // 默认雪人
      this._drawSnowman(ctx, sx, sy + bob, S);
    }

    // 对话提示（靠近但还没显示对话时）
    if (!this.showDialogue) {
      // 不显示任何东西
    }

    ctx.restore();
  }

  renderDialogue(ctx, camera) {
    if (!this.showDialogue) return;

    const text = this.getVisibleText();
    const displayName = this.getDisplayName();

    const sx = this.worldX - camera.x;
    const sy = this.worldY - camera.y;

    // 气泡位置
    const bubbleX = sx - 80;
    const bubbleY = sy - 80;
    const bubbleW = 200;
    const bubbleH = 70;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // 气泡背景
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeStyle = '#FF9F43';
    ctx.lineWidth = 2;
    roundRect(ctx, bubbleX, bubbleY, bubbleW, bubbleH, 8);
    ctx.fill();
    ctx.stroke();

    // 小三角指向NPC
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.beginPath();
    ctx.moveTo(sx + TILE_PX / 2 - 8, sy - 20);
    ctx.lineTo(sx + TILE_PX / 2 + 8, sy - 20);
    ctx.lineTo(sx + TILE_PX / 2, sy - 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FF9F43';
    ctx.stroke();

    // 名字
    ctx.fillStyle = '#FF9F43';
    ctx.font = `bold ${10 * PIXEL_SCALE}px monospace`;
    ctx.textAlign = 'left';
    ctx.fillText(displayName, bubbleX + 8, bubbleY + 18);

    // 对话内容
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `${9 * PIXEL_SCALE}px monospace`;
    const lines = wrapText(ctx, text, bubbleW - 16);
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], bubbleX + 8, bubbleY + 36 + i * 18);
    }

    // 如果文本完整显示，显示"点击继续"提示
    if (this.isTextComplete() && this.currentLine < this.dialogueLines.length - 1) {
      ctx.fillStyle = '#B8D4E3';
      ctx.font = `${7 * PIXEL_SCALE}px monospace`;
      ctx.textAlign = 'right';
      ctx.fillText('点击继续 →', bubbleX + bubbleW - 8, bubbleY + bubbleH - 8);
    }

    // 交互提示（靠近时显示）
    const promptY = sy - 24;
    ctx.fillStyle = '#FFF';
    ctx.font = `bold ${7 * PIXEL_SCALE}px monospace`;
    ctx.textAlign = 'center';
    const promptAlpha = 0.5 + Math.sin(Date.now() / 500) * 0.3;
    ctx.globalAlpha = promptAlpha;
    ctx.fillText('💬 对话', sx + TILE_PX / 2, promptY);

    ctx.restore();
  }

  _drawOldPenguin(ctx, sx, sy, S) {
    const BLACK = '#1A1A2E', WHITE = '#FFFFFF', ORANGE = '#FF9F43';
    const GREY = '#666';

    // 更大的企鹅（老企鹅比较大）
    ctx.fillStyle = BLACK;
    ctx.fillRect(sx + 1*S, sy + 2*S, 14*S, 2*S);
    ctx.fillRect(sx, sy + 4*S, 16*S, 8*S);
    ctx.fillStyle = WHITE;
    ctx.fillRect(sx + 2*S, sy + 8*S, 12*S, 6*S);
    // 眼睛
    ctx.fillRect(sx + 3*S, sy + 4*S, 3*S, 2*S);
    ctx.fillRect(sx + 10*S, sy + 4*S, 3*S, 2*S);
    ctx.fillStyle = BLACK;
    ctx.fillRect(sx + 5*S, sy + 4*S, S, S);
    ctx.fillRect(sx + 12*S, sy + 4*S, S, S);
    // 眉毛（老企鹅有白眉）
    ctx.fillStyle = GREY;
    ctx.fillRect(sx + 2*S, sy + 3*S, 5*S, S);
    ctx.fillRect(sx + 9*S, sy + 3*S, 5*S, S);
    // 嘴
    ctx.fillStyle = ORANGE;
    ctx.fillRect(sx + 6*S, sy + 7*S, 4*S, S);
    // 拐杖
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(sx + 15*S, sy + 8*S, 2*S, 10*S);
    ctx.fillRect(sx + 15*S, sy + 16*S, 4*S, S);
    // 脚
    ctx.fillStyle = ORANGE;
    ctx.fillRect(sx + 4*S, sy + 16*S, 4*S, 2*S);
    ctx.fillRect(sx + 9*S, sy + 16*S, 4*S, 2*S);
  }

  _drawSeal(ctx, sx, sy, S) {
    const GREY = '#8B8C89', WHITE = '#FFF', DARK = '#555';
    ctx.fillStyle = GREY;
    ctx.fillRect(sx + 2*S, sy + 4*S, 12*S, 10*S);
    ctx.fillStyle = WHITE;
    ctx.fillRect(sx + 3*S, sy + 7*S, 10*S, 5*S);
    ctx.fillStyle = DARK;
    ctx.fillRect(sx + 4*S, sy + 2*S, 3*S, 3*S);
    ctx.fillRect(sx + 9*S, sy + 2*S, 3*S, 3*S);
    ctx.fillStyle = WHITE;
    ctx.fillRect(sx + 5*S, sy + 3*S, S, S);
    ctx.fillRect(sx + 10*S, sy + 3*S, S, S);
    // 须
    ctx.fillStyle = '#CCC';
    ctx.fillRect(sx, sy + 8*S, 3*S, S);
    ctx.fillRect(sx + 13*S, sy + 8*S, 3*S, S);
    // 尾鳍
    ctx.fillRect(sx + 14*S, sy + 12*S, 4*S, 3*S);
  }

  _drawFox(ctx, sx, sy, S) {
    const WHITE = '#FFF', ORANGE = '#F39C12', BLACK = '#1A1A2E';
    ctx.fillStyle = ORANGE;
    ctx.fillRect(sx + 2*S, sy + 2*S, 12*S, 10*S);
    // 耳朵
    ctx.fillRect(sx + 2*S, sy, 2*S, 3*S);
    ctx.fillRect(sx + 12*S, sy, 2*S, 3*S);
    ctx.fillStyle = WHITE;
    ctx.fillRect(sx + 4*S, sy + 7*S, 8*S, 4*S);
    ctx.fillStyle = BLACK;
    ctx.fillRect(sx + 4*S, sy + 3*S, 2*S, 2*S);
    ctx.fillRect(sx + 10*S, sy + 3*S, 2*S, 2*S);
    // 尾巴
    ctx.fillStyle = ORANGE;
    ctx.fillRect(sx + 14*S, sy + 8*S, 4*S, 6*S);
    ctx.fillStyle = WHITE;
    ctx.fillRect(sx + 14*S, sy + 12*S, 4*S, 3*S);
  }

  _drawBabyPenguin(ctx, sx, sy, S) {
    const BLACK = '#1A1A2E', WHITE = '#FFF', ORANGE = '#FF9F43';
    ctx.fillStyle = BLACK;
    ctx.fillRect(sx + 2*S, sy + 2*S, 10*S, 8*S);
    ctx.fillStyle = WHITE;
    ctx.fillRect(sx + 3*S, sy + 6*S, 8*S, 4*S);
    ctx.fillStyle = WHITE;
    ctx.fillRect(sx + 3*S, sy + 3*S, 2*S, 2*S);
    ctx.fillRect(sx + 9*S, sy + 3*S, 2*S, 2*S);
    ctx.fillStyle = BLACK;
    ctx.fillRect(sx + 4*S, sy + 3*S, S, S);
    ctx.fillRect(sx + 10*S, sy + 3*S, S, S);
    ctx.fillStyle = ORANGE;
    ctx.fillRect(sx + 6*S, sy + 5*S, 2*S, S);
    ctx.fillRect(sx + 3*S, sy + 12*S, 3*S, S);
    ctx.fillRect(sx + 8*S, sy + 12*S, 3*S, S);
  }

  _drawSnowman(ctx, sx, sy, S) {
    const WHITE = '#FFF', ORANGE = '#FF9F43', BLACK = '#1A1A2E';
    ctx.fillStyle = WHITE;
    ctx.fillRect(sx + 2*S, sy + 4*S, 12*S, 12*S);
    ctx.fillStyle = BLACK;
    ctx.fillRect(sx + 4*S, sy + 6*S, 2*S, 2*S);
    ctx.fillRect(sx + 10*S, sy + 6*S, 2*S, 2*S);
    ctx.fillStyle = ORANGE;
    ctx.fillRect(sx + 7*S, sy + 8*S, 3*S, 3*S);
    // 帽子
    ctx.fillStyle = '#2E5A7C';
    ctx.fillRect(sx + 4*S, sy, 8*S, 3*S);
    ctx.fillRect(sx + 3*S, sy, 10*S, S);
    // 围巾
    ctx.fillStyle = '#FF6B6B';
    ctx.fillRect(sx + 2*S, sy + 4*S, 12*S, 2*S);
    ctx.fillRect(sx + 10*S, sy + 4*S, 4*S, 6*S);
  }
}

// 文字换行
function wrapText(ctx, text, maxWidth) {
  const lines = [];
  let currentLine = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '\n') {
      lines.push(currentLine);
      currentLine = '';
      continue;
    }
    const testLine = currentLine + char;
    if (ctx.measureText(testLine).width > maxWidth && currentLine.length > 0) {
      lines.push(currentLine);
      currentLine = char;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

// 圆角矩形
function roundRect(ctx, x, y, w, h, r) {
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

module.exports = { NPC };
