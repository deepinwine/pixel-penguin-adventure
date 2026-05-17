/**
 * 输入管理器 - 触摸和虚拟按键
 *
 * 修复：多点触控时不会因松开一个手指而重置所有按键
 */

class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = { left: false, right: false, jump: false, attack: false };
    this.btnMap = {}; // touchId -> buttonId 映射
    this.virtualButtons = [];
  }

  init() {
    this.setupVirtualButtons();

    wx.onTouchStart((e) => {
      this._processNewTouches(e.touches);
    });

    wx.onTouchMove((e) => {
      // 重新计算所有按键
      this._recalcFromTouches(e.touches);
    });

    wx.onTouchEnd((e) => {
      // 移除已松开的触摸映射
      if (e.changedTouches) {
        for (const t of e.changedTouches) {
          delete this.btnMap[t.identifier];
        }
      }
      // 根据仍在按住的触摸重新计算
      this._recalcFromTouches(e.touches || []);
    });

    wx.onTouchCancel((e) => {
      if (e.changedTouches) {
        for (const t of e.changedTouches) {
          delete this.btnMap[t.identifier];
        }
      }
      this._recalcFromTouches([]);
    });
  }

  setupVirtualButtons() {
    const sw = this.canvas.width;
    const sh = this.canvas.height;
    const bs = 56; // 按钮尺寸
    const p = 20;  // 边距

    this.virtualButtons = [
      { id: 'left',   x: p,                  y: sh - p - bs * 2 - 10, w: bs, h: bs, label: '◀' },
      { id: 'right',  x: p + bs + 10,        y: sh - p - bs * 2 - 10, w: bs, h: bs, label: '▶' },
      { id: 'jump',   x: sw - p - bs,        y: sh - p - bs * 2 - 10, w: bs, h: bs, label: '▲' },
      { id: 'attack', x: sw - p - bs*2 - 10, y: sh - p - bs,          w: bs, h: bs, label: '❄' },
    ];
  }

  _screenToCanvas(clientX, clientY) {
    const sys = wx.getSystemInfoSync();
    return {
      x: clientX * this.canvas.width / sys.windowWidth,
      y: clientY * this.canvas.height / sys.windowHeight
    };
  }

  _hitTest(cx, cy) {
    for (const btn of this.virtualButtons) {
      if (cx >= btn.x && cx <= btn.x + btn.w && cy >= btn.y && cy <= btn.y + btn.h) {
        return btn.id;
      }
    }
    return null;
  }

  _processNewTouches(touches) {
    if (!touches) return;
    for (const t of touches) {
      const pos = this._screenToCanvas(t.clientX, t.clientY);
      const btnId = this._hitTest(pos.x, pos.y);
      if (btnId) {
        this.btnMap[t.identifier] = btnId;
      }
    }
    this._recalcKeys();
  }

  _recalcFromTouches(touches) {
    // 先清空所有映射，重建
    this.btnMap = {};
    if (touches) {
      for (const t of touches) {
        const pos = this._screenToCanvas(t.clientX, t.clientY);
        const btnId = this._hitTest(pos.x, pos.y);
        if (btnId) {
          this.btnMap[t.identifier] = btnId;
        }
      }
    }
    this._recalcKeys();
  }

  _recalcKeys() {
    this.keys.left = false;
    this.keys.right = false;
    this.keys.jump = false;
    this.keys.attack = false;

    for (const tid in this.btnMap) {
      const btnId = this.btnMap[tid];
      if (btnId && this.keys.hasOwnProperty(btnId)) {
        this.keys[btnId] = true;
      }
    }
  }

  renderVirtualButtons(ctx) {
    ctx.save();
    for (const btn of this.virtualButtons) {
      const active = this.keys[btn.id];
      ctx.globalAlpha = active ? 0.55 : 0.22;
      ctx.fillStyle = active ? '#FF9F43' : '#FFFFFF';
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;

      const r = 10;
      ctx.beginPath();
      ctx.moveTo(btn.x + r, btn.y);
      ctx.lineTo(btn.x + btn.w - r, btn.y);
      ctx.quadraticCurveTo(btn.x + btn.w, btn.y, btn.x + btn.w, btn.y + r);
      ctx.lineTo(btn.x + btn.w, btn.y + btn.h - r);
      ctx.quadraticCurveTo(btn.x + btn.w, btn.y + btn.h, btn.x + btn.w - r, btn.y + btn.h);
      ctx.lineTo(btn.x + r, btn.y + btn.h);
      ctx.quadraticCurveTo(btn.x, btn.y + btn.h, btn.x, btn.y + btn.h - r);
      ctx.lineTo(btn.x, btn.y + r);
      ctx.quadraticCurveTo(btn.x, btn.y, btn.x + r, btn.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2);
    }
    ctx.restore();
  }
}

module.exports = { InputManager };