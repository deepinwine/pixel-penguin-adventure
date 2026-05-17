/**
 * 关卡系统 - 地图、碰撞、敌人管理、通关目标
 *
 * 坐标系：
 * - Tiles 数组使用 tile 坐标 (0,0)~(width-1,height-1)
 * - 企鹅坐标是世界像素坐标
 * - 一个 tile = TILE_SIZE * PIXEL_SCALE 世界像素（16*2=32）
 * - 渲染时再减去 camera 偏移
 */

const { LEVEL_DATA, getLevelData, getTotalLevels } = require('./levels-data');

const TILE_SIZE = 16;
const PIXEL_SCALE = 2;
const TILE_PX = TILE_SIZE * PIXEL_SCALE; // 32 世界像素 per tile

const TILE_COLORS = {
  0: null,          // 空（天空）
  1: '#E8F4F8',     // 雪
  2: '#B8D4E3',     // 冰
  3: '#6BA3C7',     // 深冰
  4: '#2E5A7C',     // 冰墙（实心）
  5: '#FFEAA7',     // 热源/火
  6: '#4A90D9',     // 水
  7: '#7BED9F',     // 草
  8: '#A0522D',     // 木桥
  9: '#FF6B6B',     // 岩浆
  10: '#D4A574',    // 沙
  11: '#95A5A6',    // 石
  12: '#F39C12',    // 冰晶标识
  13: '#E74C3C',    // 危险刺
  14: '#FFFFFF',    // 终点旗帜杆
  15: '#FFD700',    // 终点标记
  16: '#8B4513',    // 机关门（冰冻弹打开）
  17: '#1A3A6C',    // 深水（减速更强）
  18: '#FFD700',    // 金币
};

const SOLID = new Set([1, 2, 4, 7, 8, 11, 16]); // 16机关门关着时是实心
const DANGER = new Set([13]);
const WATER = new Set([6, 17]);
const LAVA = new Set([9]);

// canvas大小引用（由game.js设置）
let canvasW = 375;
let canvasH = 667;

function setCanvasSize(w, h) {
  canvasW = w;
  canvasH = h;
}

class Level {
  constructor(data) {
    this.name = data.name;
    this.width = data.width;
    this.height = data.height;
    this.tiles = data.tiles;
    this.spawn = data.spawn;
    this.collectibles = [];
    this.npcs = [];
    this.enemies = [];
    this.goalX = data.goalX;
    this.goalY = data.goalY;
    this.goalActive = false;
    this._loadEntities(data.entities || []);
  }

  _loadEntities(entities) {
    for (const e of entities) {
      if (e.type === 'fish' || e.type === 'crystal' || e.type === 'coin') {
        this.collectibles.push({ ...e, collected: false, pickupTime: 0 });
      } else if (e.type === 'npc') {
        this.npcs.push(e);
      } else if (e.type === 'enemy') {
        this.enemies.push({
          x: e.x, y: e.y, name: e.name || 'ice_crab',
          alive: true, frozen: 0
        });
      }
    }
  }

  getCrystalCount() { return this.collectibles.filter(c => c.type === 'crystal').length; }
  getCollectedCrystalCount() { return this.collectibles.filter(c => c.type === 'crystal' && c.collected).length; }
  allCrystalsCollected() { const cs = this.collectibles.filter(c => c.type === 'crystal'); return cs.length > 0 && cs.every(c => c.collected); }
  getFishCount() { return this.collectibles.filter(c => c.type === 'fish').length; }
  getCollectedFishCount() { return this.collectibles.filter(c => c.type === 'fish' && c.collected).length; }
  getCoinCount() { return this.collectibles.filter(c => c.type === 'coin').length; }
  getCollectedCoinCount() { return this.collectibles.filter(c => c.type === 'coin' && c.collected).length; }

  isSolid(tx, ty) {
    if (tx < 0 || tx >= this.width || ty < 0 || ty >= this.height) return true;
    return SOLID.has(this.tiles[ty]?.[tx] ?? 0);
  }

  isOnIce(worldX, worldY) {
    const tx = Math.floor(worldX / TILE_PX);
    const ty = Math.floor(worldY / TILE_PX);
    if (tx < 0 || tx >= this.width || ty < 0 || ty >= this.height) return false;
    return this.tiles[ty]?.[tx] === 2;
  }

  isWater(worldX, worldY) {
    const tx = Math.floor(worldX / TILE_PX);
    const ty = Math.floor(worldY / TILE_PX);
    if (tx < 0 || tx >= this.width || ty < 0 || ty >= this.height) return false;
    return WATER.has(this.tiles[ty]?.[tx] ?? 0);
  }

  freezeWater(worldX, worldY) {
    const tx = Math.floor(worldX / TILE_PX);
    const ty = Math.floor(worldY / TILE_PX);
    if (tx >= 0 && tx < this.width && ty >= 0 && ty < this.height) {
      const tile = this.tiles[ty][tx];
      if (tile === 6) {
        this.tiles[ty][tx] = 2;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = tx + dx, ny = ty + dy;
            if (nx >= 0 && nx < this.width && ny >= 0 && ny < this.height && this.tiles[ny][nx] === 6) {
              this.tiles[ny][nx] = 2;
            }
          }
        }
        return true;
      } else if (tile === 17) {
        this.tiles[ty][tx] = 6;
        return true;
      }
    }
    return false;
  }

  openDoor(tx, ty) {
    if (tx >= 0 && tx < this.width && ty >= 0 && ty < this.height && this.tiles[ty][tx] === 16) {
      this.tiles[ty][tx] = 0;
      return true;
    }
    return false;
  }

  _toTile(worldVal) { return Math.floor(worldVal / TILE_PX); }

  checkCollision(entity) {
    const ew = entity.width * PIXEL_SCALE;
    const eh = entity.height * PIXEL_SCALE;
    const ex = entity.x, ey = entity.y;

    const botY = ey + eh;
    const blx = this._toTile(ex + 1), brx = this._toTile(ex + ew - 1), botTy = this._toTile(botY);
    if (this.isSolid(blx, botTy) || this.isSolid(brx, botTy)) {
      entity.y = botTy * TILE_PX - eh;
      entity.vy = 0;
      entity.grounded = true;
    } else entity.grounded = false;

    const topTy = this._toTile(ey);
    const tlx = this._toTile(ex + 1), trx = this._toTile(ex + ew - 1);
    if (this.isSolid(tlx, topTy) || this.isSolid(trx, topTy)) {
      entity.y = (topTy + 1) * TILE_PX;
      entity.vy = 0;
    }

    const leftTx = this._toTile(ex);
    const lty = this._toTile(ey + 2), lby = this._toTile(ey + eh - 2);
    if (this.isSolid(leftTx, lty) || this.isSolid(leftTx, lby)) {
      entity.x = (leftTx + 1) * TILE_PX;
      entity.vx = 0;
    }

    const rightTx = this._toTile(ex + ew);
    const rty = this._toTile(ey + 2), rby = this._toTile(ey + eh - 2);
    if (this.isSolid(rightTx, rty) || this.isSolid(rightTx, rby)) {
      entity.x = rightTx * TILE_PX - ew;
      entity.vx = 0;
    }

    const cTx = this._toTile(ex + ew / 2), cTy = this._toTile(ey + eh / 2);
    const ct = this.tiles[cTy]?.[cTx] ?? 0;
    if (DANGER.has(ct)) entity.hurt(1);
    if (LAVA.has(ct)) entity.hurt(2);

    if (ct === 6) { entity.vx *= 0.6; entity.vy *= 0.6; }
    else if (ct === 17) { entity.vx *= 0.35; entity.vy *= 0.35; }

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (this.tiles[cTy + dy]?.[cTx + dx] === 5) {
          entity.temperature = Math.min(entity.maxTemp, entity.temperature + 30 / 60);
        }
      }
    }

    if (ct === 3) entity.temperature -= 0.8 / 60;

    if (entity.y > this.height * TILE_PX + 100) {
      entity.hurt(1);
      entity.y = this.spawn ? this.spawn.y : 100;
      entity.vy = 0;
    }
  }

  checkGoal(px, py) {
    if (!this.goalActive || this.goalX == null || this.goalY == null) return false;
    const gx = this.goalX * TILE_PX + TILE_PX / 2;
    const gy = this.goalY * TILE_PX + TILE_PX / 2;
    return Math.sqrt((px - gx) ** 2 + (py - gy) ** 2) < TILE_PX * 1.5;
  }

  render(ctx, camera) {
    const startX = Math.max(0, Math.floor(camera.x / TILE_PX));
    const startY = Math.max(0, Math.floor(camera.y / TILE_PX));
    const endX = Math.min(this.width, startX + Math.ceil(canvasW / TILE_PX) + 2);
    const endY = Math.min(this.height, startY + Math.ceil(canvasH / TILE_PX) + 2);

    ctx.imageSmoothingEnabled = false;

    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const tile = this.tiles[y]?.[x];
        const color = TILE_COLORS[tile];
        if (!color) continue;

        const rx = x * TILE_PX - camera.x;
        const ry = y * TILE_PX - camera.y;

        ctx.fillStyle = color;
        ctx.fillRect(rx, ry, TILE_PX, TILE_PX);

        // 特效
        if (tile === 2) { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(rx + 4, ry + TILE_PX * 0.3, TILE_PX - 8, 2); }
        else if (tile === 1) { ctx.fillStyle = '#FFF'; ctx.fillRect(rx, ry, TILE_PX, 2); }
        else if (tile === 6) { ctx.fillStyle = 'rgba(255,255,255,0.15)'; const wo = Math.sin(Date.now() / 500 + x) * 2; ctx.fillRect(rx + wo, ry + TILE_PX * 0.4, TILE_PX * 0.6, 2); }
        else if (tile === 17) {
          ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(rx, ry, TILE_PX, TILE_PX);
          ctx.fillStyle = 'rgba(255,255,255,0.1)'; const bo = Math.sin(Date.now() / 300 + x + y) * 3; ctx.fillRect(rx + 4 + bo, ry + TILE_PX * 0.3, 4, 4);
          ctx.fillStyle = 'rgba(255,255,255,0.08)'; const bo2 = Math.cos(Date.now() / 400 + x) * 4; ctx.fillRect(rx + 18 + bo2, ry + TILE_PX * 0.5, 3, 3);
        } else if (tile === 5) {
          const fs = Math.sin(Date.now() / 200 + x + y) * 3 + 4;
          ctx.fillStyle = '#FF6B6B'; ctx.fillRect(rx + TILE_PX/2 - fs/2, ry + 2, fs, fs);
          ctx.fillStyle = '#FFEAA7'; ctx.fillRect(rx + TILE_PX/2 - 1, ry, 2, 4);
        } else if (tile === 9) {
          const ms = Math.sin(Date.now() / 300 + x) * 2 + 3;
          ctx.fillStyle = '#FF4500'; ctx.fillRect(rx + TILE_PX/2 - ms/2, ry + 2, ms, TILE_PX - 4);
          ctx.fillStyle = '#FFD700'; ctx.fillRect(rx + TILE_PX/2 - 1, ry + TILE_PX/2, 2, 2);
        } else if (tile === 13) {
          ctx.fillStyle = '#C0392B'; for (let i = 0; i < 3; i++) ctx.fillRect(rx + i * TILE_PX/3 + TILE_PX/6 - 2, ry, 4, TILE_PX * 0.6);
        } else if (tile === 16) {
          ctx.fillStyle = '#A0522D'; ctx.fillRect(rx, ry + 2, TILE_PX, 4); ctx.fillRect(rx, ry + TILE_PX - 6, TILE_PX, 4);
          ctx.fillStyle = '#654321'; ctx.fillRect(rx, ry + 6, 4, 10); ctx.fillRect(rx + TILE_PX - 4, ry + 6, 4, 10);
          ctx.fillStyle = '#FFD700'; ctx.fillRect(rx + TILE_PX/2 - 3, ry + TILE_PX/2 - 3, 6, 6);
          ctx.fillStyle = '#1A1A2E'; ctx.fillRect(rx + TILE_PX/2 - 3, ry + TILE_PX/2 - 1, 6, 2);
        } else if (tile === 18) {
          const coinShine = Math.sin(Date.now() / 300 + x + y) * 0.3 + 0.7;
          ctx.fillStyle = `rgba(255,215,0,${coinShine})`; ctx.fillRect(rx + 4, ry + 9, 6, 6);
          ctx.fillStyle = '#FFF'; ctx.fillRect(rx + 5, ry + 10, 3, 2);
          ctx.fillStyle = `rgba(255,215,0,${coinShine * 0.6})`; ctx.fillRect(rx, ry + 8, 14, 8);
        }
      }
    }

    // 终点
    if (this.goalX != null && this.goalY != null) {
      const gx = this.goalX * TILE_PX - camera.x, gy = this.goalY * TILE_PX - camera.y;
      const pulse = Math.sin(Date.now() / 400) * 0.2 + 0.8;
      if (this.goalActive) {
        ctx.save(); ctx.globalAlpha = pulse;
        ctx.fillStyle = '#FFD700'; ctx.beginPath(); ctx.arc(gx + TILE_PX/2, gy + TILE_PX/2, TILE_PX*0.9, 0, Math.PI*2); ctx.fill();
        ctx.globalAlpha = 0.6; ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(gx + TILE_PX/2, gy + TILE_PX/2, TILE_PX*0.5, 0, Math.PI*2); ctx.fill();
        ctx.globalAlpha = 1; ctx.fillStyle = '#FFF'; ctx.fillRect(gx + 2, gy, 3, TILE_PX);
        ctx.fillStyle = '#FFD700'; ctx.fillRect(gx + 5, gy + 2, 12, 8);
        ctx.fillStyle = '#FF9F43'; ctx.fillRect(gx + 5, gy + 2, 12, 2);
        ctx.fillStyle = '#FFF'; ctx.font = `${8*PIXEL_SCALE}px monospace`; ctx.textAlign = 'center'; ctx.fillText('★', gx + 11, gy + 14);
        ctx.restore();
      } else {
        ctx.fillStyle = '#555'; ctx.fillRect(gx + 2, gy, 3, TILE_PX);
        ctx.fillStyle = '#444'; ctx.fillRect(gx + 5, gy + 2, 12, 8);
        ctx.fillStyle = '#FFF'; ctx.font = `${6*PIXEL_SCALE}px monospace`; ctx.textAlign = 'center'; ctx.fillText('需要冰晶', gx + 11, gy - 4);
      }
    }

    // 收集品
    for (const c of this.collectibles) {
      if (c.collected) continue;
      const cx = c.x * TILE_PX - camera.x;
      const cy = c.y * TILE_PX - camera.y + Math.sin(Date.now() / 300 + c.x) * 3;

      if (c.type === 'coin') {
        const cs = Math.sin(Date.now() / 300 + c.x + c.y) * 0.3 + 0.7;
        ctx.fillStyle = `rgba(255,215,0,${cs})`; ctx.fillRect(cx + 2, cy + 10, 10, 10);
        ctx.fillStyle = `rgba(255,255,255,${cs})`; ctx.fillRect(cx + 3, cy + 12, 3, 2);
        ctx.fillStyle = '#B8860B'; ctx.fillRect(cx + 6, cy + 13, 2, 2);
      } else if (c.type === 'crystal') {
        ctx.fillStyle = '#6BCEFF'; ctx.fillRect(cx + 4, cy + 2, 8, 12); ctx.fillRect(cx + 2, cy + 4, 12, 8);
        ctx.fillStyle = '#FFF'; ctx.fillRect(cx + 6, cy + 4, 3, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(cx + 6, cy + 2, 3, 2);
      } else {
        ctx.fillStyle = '#FF9F43'; ctx.fillRect(cx + 2, cy + 6, 12, 4); ctx.fillRect(cx, cy + 4, 4, 8); ctx.fillRect(cx + 14, cy + 5, 3, 6);
        ctx.fillStyle = '#FFF'; ctx.fillRect(cx + 4, cy + 7, 2, 2);
      }
    }
  }
}

module.exports = { Level, LEVEL_DATA, getLevelData, getTotalLevels, TILE_SIZE, PIXEL_SCALE, TILE_PX, setCanvasSize, TILE_COLORS };
