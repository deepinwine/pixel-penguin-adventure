/**
 * 像素企鹅探险 - 游戏入口
 * Pixel Penguin Adventure - WeChat Mini Game
 *
 * 坐标系：Tile坐标 × TILE_PX(32) = 世界像素坐标
 * 渲染时减去 camera 偏移
 */

const canvas = wx.createCanvas();
const ctx = canvas.getContext('2d');

const systemInfo = wx.getSystemInfoSync();
const windowWidth = systemInfo.windowWidth;
const windowHeight = systemInfo.windowHeight;
const canvasW = canvas.width;
const canvasH = canvas.height;

// ===== 游戏常量 =====
const TILE_SIZE = 16;
const PIXEL_SCALE = 2;
const TILE_PX = TILE_SIZE * PIXEL_SCALE;

ctx.imageSmoothingEnabled = false;

// ===== 加载模块 =====
const { Penguin, SKINS } = require('./src/entities/Penguin');
const { Level, LEVEL_DATA, getLevelData, getTotalLevels, setCanvasSize } = require('./src/core/Level');
const { setGameSeed } = require('./src/core/LevelGenerator');
const { InputManager } = require('./src/core/InputManager');
const { AudioManager } = require('./src/core/AudioManager');
const { SaveManager } = require('./src/core/SaveManager');
const { Effects } = require('./src/core/Effects');
const { AchievementManager } = require('./src/core/Achievements');
const { Enemy } = require('./src/entities/Enemy');
const { NPC } = require('./src/entities/NPC');

setCanvasSize(canvasW, canvasH);

// ===== 游戏状态 =====
const STATE = { MENU: 0, PLAYING: 1, GAME_OVER: 2, LEVEL_COMPLETE: 3, ACHIEVEMENTS: 4, SHOP: 5, BOSS_BATTLE: 6, VICTORY: 7 };

class Game {
  constructor() {
    this.state = STATE.MENU;
    this.lastTime = Date.now();
    this.input = new InputManager(canvas);
    this.audio = new AudioManager();
    this.save = new SaveManager();
    this.effects = new Effects();
    this.achievements = new AchievementManager(this.save);
    this.penguin = null;
    this.level = null;
    this.currentLevelId = 1;
    this.camera = { x: 0, y: 0 };
    this.projectiles = [];
    this.enemyInstances = [];
    this.npcInstances = [];
    this.gameTime = 0;
    this.snowflakes = [];
    this.startBtn = null;
    this.menuAlpha = 0;
    this.menuTitleY = -60;

    // 引导系统
    this.showGuide = true;
    this.guideTimer = 0;
    this.guideAlpha = 1;

    // 统计
    this.deathCount = 0;
    this.fishCollected = 0;
    this.crystalsCollected = 0;
    this.coinsCollected = 0;
    this.hurtFlash = 0;

    // Boss
    this.boss = null;
    this.bossHits = 0;
    this.bossHitCooldown = 0;

    // 按钮列表
    this.lcButtons = [];
    this.menuButtons = [];
    this.shopItems = [];

    // 初始化雪花
    for (let i = 0; i < 40; i++) {
      this.snowflakes.push({
        x: Math.random() * canvasW, y: Math.random() * canvasH,
        size: Math.random() * 3 + 1, speedY: Math.random() * 30 + 15,
        speedX: Math.random() * 10 - 5, opacity: Math.random() * 0.4 + 0.15
      });
    }
  }

  init() {
    console.log('[冰晶冒险] 初始化...');
    this.input.init();
    wx.onTouchStart(this.onTouch.bind(this));

    const saveData = this.save.load();
    this.showGuide = saveData.settings.showGuide !== false;
    this.guideAlpha = this.showGuide ? 1 : 0;
    this.achievements.init();

    // 加载游戏种子（每局随机）
    this._applyGameSeed(saveData.gameSeed);

    console.log('[冰晶冒险] 就绪！');
  }

  _applyGameSeed(seed) {
    if (seed == null) {
      seed = Math.floor(Math.random() * 2147483647);
      const data = this.save.load();
      data.gameSeed = seed;
      this.save.save(data);
    }
    setGameSeed(seed);
    console.log('[冰晶冒险] 游戏种子:', seed);
  }

  _setupShop() {
    const data = this.save.load();
    const skins = data.skins || ['default'];
    const active = data.activeSkin || 'default';
    this.shopItems = [
      { id: 'default', ...SKINS.default, owned: true, active: active === 'default' },
      { id: 'gold', ...SKINS.gold, owned: skins.includes('gold'), active: active === 'gold' },
      { id: 'red_scarf', ...SKINS.red_scarf, owned: skins.includes('red_scarf'), active: active === 'red_scarf' },
      { id: 'robot', ...SKINS.robot, owned: skins.includes('robot'), active: active === 'robot' },
    ];
  }

  onTouch(e) {
    const t = e.touches[0];
    if (!t) return;
    const tx = t.clientX * canvasW / windowWidth;
    const ty = t.clientY * canvasH / windowHeight;

    if (this.state === STATE.MENU) {
      for (const btn of this.menuButtons) {
        if (tx >= btn.x && tx <= btn.x + btn.w && ty >= btn.y && ty <= btn.y + btn.h) {
          this.audio.playUI();
          if (btn.id === 'start') {
            const sd = this.save.load();
            const nextLvl = sd.unlockedLevels && sd.unlockedLevels.length > 0 ? Math.max(...sd.unlockedLevels) : 1;
            this.startGame(nextLvl);
          }
          else if (btn.id === 'newgame') {
            // 生成新游戏种子→所有随机地图重新生成
            const newSeed = Math.floor(Math.random() * 2147483647);
            const data = this.save.load();
            data.gameSeed = newSeed;
            data.unlockedLevels = [1];
            data.completedLevels = [];
            this.save.save(data);
            this._applyGameSeed(newSeed);
            this.startGame(1);
          }
          else if (btn.id === 'achievements') { this.state = STATE.ACHIEVEMENTS; }
          else if (btn.id === 'shop') { this.state = STATE.SHOP; this._setupShop(); }
          return;
        }
      }
    } else if (this.state === STATE.ACHIEVEMENTS || this.state === STATE.SHOP) {
      if (tx >= 10 && tx <= 90 && ty >= 10 && ty <= 50) {
        this.audio.playUI();
        this.state = STATE.MENU;
        this.menuAlpha = 0;
        return;
      }
      if (this.state === STATE.SHOP) this._handleShopTouch(tx, ty);
    } else if (this.state === STATE.GAME_OVER) {
      this.audio.playUI();
      this.restartGame();
    } else if (this.state === STATE.LEVEL_COMPLETE) {
      this.audio.playUI();
      for (const btn of this.lcButtons) {
        if (tx >= btn.x && tx <= btn.x + btn.w && ty >= btn.y && ty <= btn.y + btn.h) {
          if (btn.id === 'next') {
            const nextId = this.currentLevelId + 1;
            if (nextId <= getTotalLevels()) { this.startGame(nextId); }
            else { this.state = STATE.VICTORY; this.effects.startVictory(canvasW, canvasH); }
          } else if (btn.id === 'restart') { this.restartGame(); }
          else if (btn.id === 'menu') { this.state = STATE.MENU; this.menuAlpha = 0; this.penguin = null; this.level = null; }
          return;
        }
      }
    } else if (this.state === STATE.VICTORY) {
      this.audio.playUI();
      this.state = STATE.MENU;
      this.menuAlpha = 0;
      this.effects.stopVictory();
      this.penguin = null;
      this.level = null;
    }
  }

  _handleShopTouch(tx, ty) {
    for (const item of this.shopItems) {
      if (!item._btn) continue;
      const btn = item._btn;
      if (tx >= btn.x && tx <= btn.x + btn.w && ty >= btn.y && ty <= btn.y + btn.h) {
        if (item.owned) { this.save.setActiveSkin(item.id); this.audio.playUI(); this._setupShop(); }
        else {
          const data = this.save.load();
          if (data.coins >= item.cost) {
            if (this.save.spendCoins(item.cost)) { this.save.unlockSkin(item.id); this.save.setActiveSkin(item.id); this.audio.playCollect('crystal'); this._setupShop(); }
          }
        }
        return;
      }
    }
  }

  // Boss AI
  _updateBoss(dt) {
    const b = this.boss;
    if (!b || !b.alive) return;

    b.x += b.vx * dt;
    // Boss arena bounds
    const arenaLeft = 14 * TILE_PX;
    const arenaRight = 28 * TILE_PX;
    if (b.x < arenaLeft) { b.x = arenaLeft; b.vx = Math.abs(b.vx); }
    if (b.x + b.pixelW > arenaRight) { b.x = arenaRight - b.pixelW; b.vx = -Math.abs(b.vx); }

    // Shoot ice balls
    b.shootTimer += dt;
    if (b.shootTimer >= b.shootInterval) {
      b.shootTimer = 0;
      const dx = this.penguin.x - b.x;
      const dirX = dx > 0 ? 1 : -1;
      b.projectiles.push({
        x: b.x + (dirX > 0 ? b.pixelW : 0),
        y: b.y - b.pixelH / 2,
        vx: dirX * 180,
        vy: -80,
        life: 3
      });
    }

    // Update boss projectiles
    for (let i = b.projectiles.length - 1; i >= 0; i--) {
      const p = b.projectiles[i];
      p.x += p.vx * dt;
      p.vy += 200 * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) { b.projectiles.splice(i, 1); continue; }
      // Hit penguin
      const pw = this.penguin.width * PIXEL_SCALE;
      const ph = this.penguin.height * PIXEL_SCALE;
      if (p.x > this.penguin.x && p.x < this.penguin.x + pw &&
          p.y > this.penguin.y && p.y < this.penguin.y + ph) {
        this.penguin.hurt(1);
        this.hurtFlash = 1;
        this.audio.playHurt();
        b.projectiles.splice(i, 1);
      }
    }
  }

  _renderBoss(ctx, camera) {
    const b = this.boss;
    if (!b || !b.alive) return;
    const S = PIXEL_SCALE;
    const sx = b.x - camera.x;
    const sy = b.y - camera.y - b.pixelH;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // 冰巨人身体
    ctx.fillStyle = '#2E5A7C';
    ctx.fillRect(sx + 4*S, sy + 2*S, 24*S, 20*S);
    ctx.fillStyle = '#4A90D9';
    ctx.fillRect(sx + 6*S, sy + 8*S, 20*S, 12*S);
    // 头部
    ctx.fillStyle = '#2E5A7C';
    ctx.fillRect(sx + 8*S, sy - 6*S, 16*S, 10*S);
    // 眼睛
    ctx.fillStyle = '#FF4444';
    const eyeGlow = Math.sin(Date.now() / 200) * 0.3 + 0.7;
    ctx.fillRect(sx + 10*S, sy - 4*S, 4*S, 3*S);
    ctx.fillRect(sx + 18*S, sy - 4*S, 4*S, 3*S);
    // 嘴
    ctx.fillStyle = '#1A1A2E';
    ctx.fillRect(sx + 12*S, sy + 2*S, 8*S, 2*S);
    // 冰刺
    ctx.fillStyle = '#6BCEFF';
    ctx.fillRect(sx + 2*S, sy, 3*S, 6*S);
    ctx.fillRect(sx + 27*S, sy, 3*S, 6*S);
    ctx.fillRect(sx + 14*S, sy - 8*S, 4*S, 4*S);
    // 手臂
    ctx.fillStyle = '#2E5A7C';
    const armSwing = Math.sin(Date.now() / 300) * 2 * S;
    ctx.fillRect(sx - 2*S, sy + 8*S + armSwing, 6*S, 10*S);
    ctx.fillRect(sx + 28*S, sy + 8*S - armSwing, 6*S, 10*S);
    // 脚
    ctx.fillStyle = '#1A1A2E';
    ctx.fillRect(sx + 6*S, sy + 22*S, 8*S, 4*S);
    ctx.fillRect(sx + 18*S, sy + 22*S, 8*S, 4*S);

    // 被冰冻后裂纹效果
    if (this.bossHits > 0 && this.boss) {
      const maxCracks = Math.min(this.bossHits * 3, this.boss.maxHealth * 3);
      ctx.fillStyle = 'rgba(107,206,255,0.5)';
      for (let i = 0; i < maxCracks; i++) {
        ctx.fillRect(sx + (5 + i * 7) * S, sy + (3 + i * 5) * S, 4*S, 2*S);
      }
    }

    ctx.restore();

    // Boss冰弹
    for (const p of b.projectiles) {
      const px = p.x - camera.x;
      const py = p.y - camera.y;
      ctx.fillStyle = '#6BCEFF';
      ctx.fillRect(px - 4, py - 4, 8, 8);
      ctx.fillStyle = 'rgba(107,206,255,0.3)';
      ctx.fillRect(px - 6, py - 6, 12, 12);
    }
  }

  renderAchievementsPage() {
    const grad = ctx.createLinearGradient(0, 0, 0, canvasH);
    grad.addColorStop(0, '#0a0e27');
    grad.addColorStop(1, '#1a1a5e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);

    // 返回按钮
    ctx.fillStyle = '#FF9F43';
    roundRect(ctx, 10, 10, 80, 40, 6); ctx.fill();
    ctx.fillStyle = '#FFF'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
    ctx.fillText('← 返回', 50, 35);

    // 标题
    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('🏆 成就', canvasW / 2, 60);

    const allAch = this.achievements.getAllAchievements();
    const startY = 80;
    const itemH = 50;

    for (let i = 0; i < allAch.length; i++) {
      const ach = allAch[i];
      const y = startY + i * itemH;
      if (y > canvasH - 20) break;

      ctx.fillStyle = ach.unlocked ? 'rgba(255,215,0,0.15)' : 'rgba(255,255,255,0.05)';
      roundRect(ctx, 15, y, canvasW - 30, itemH - 6, 8); ctx.fill();
      ctx.strokeStyle = ach.unlocked ? '#FFD700' : '#444'; ctx.lineWidth = 1;
      roundRect(ctx, 15, y, canvasW - 30, itemH - 6, 8); ctx.stroke();

      ctx.font = '20px monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = ach.unlocked ? '#FFF' : '#555';
      ctx.fillText(ach.icon, 25, y + 20);
      ctx.font = 'bold 12px monospace';
      ctx.fillText(ach.unlocked ? ach.name : '???', 55, y + 17);
      ctx.font = '10px monospace';
      ctx.fillStyle = ach.unlocked ? '#B8D4E3' : '#444';
      ctx.fillText(ach.desc, 55, y + 32);
    }
  }

  renderShop() {
    const grad = ctx.createLinearGradient(0, 0, 0, canvasH);
    grad.addColorStop(0, '#0a0e27');
    grad.addColorStop(1, '#1a3a2e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);

    // 返回按钮
    ctx.fillStyle = '#FF9F43';
    roundRect(ctx, 10, 10, 80, 40, 6); ctx.fill();
    ctx.fillStyle = '#FFF'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
    ctx.fillText('← 返回', 50, 35);

    // 标题
    const data = this.save.load();
    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('🛒 皮肤商店', canvasW / 2, 60);
    ctx.fillStyle = '#FFF'; ctx.font = '14px monospace';
    ctx.fillText(`🪙 金币: ${data.coins || 0}`, canvasW / 2, 82);

    const startY = 100;
    const itemH = 90;

    for (let i = 0; i < this.shopItems.length; i++) {
      const item = this.shopItems[i];
      const y = startY + i * itemH;
      if (y > canvasH - 30) break;

      ctx.fillStyle = item.active ? 'rgba(255,215,0,0.2)' : item.owned ? 'rgba(107,206,255,0.1)' : 'rgba(255,255,255,0.05)';
      roundRect(ctx, 15, y, canvasW - 30, itemH - 10, 8); ctx.fill();
      ctx.strokeStyle = item.active ? '#FFD700' : item.owned ? '#6BCEFF' : '#555'; ctx.lineWidth = item.active ? 2 : 1;
      roundRect(ctx, 15, y, canvasW - 30, itemH - 10, 8); ctx.stroke();

      ctx.fillStyle = '#FFF'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'left';
      ctx.fillText(item.name, 25, y + 22);
      ctx.fillStyle = '#B8D4E3'; ctx.font = '11px monospace';
      ctx.fillText(item.desc, 25, y + 40);

      if (item.owned) {
        ctx.fillStyle = item.active ? '#FFD700' : '#6BCEFF';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(item.active ? '✓ 使用中' : '选择', canvasW - 100, y + 30);
      } else {
        ctx.fillStyle = '#FFD700'; ctx.font = 'bold 12px monospace';
        ctx.fillText(`🪙${item.cost}`, canvasW - 100, y + 30);
      }

      item._btn = { x: 15, y: y, w: canvasW - 30, h: itemH - 10 };
    }
  }

  renderVictory() {
    // 彩虹背景
    const t = Date.now() / 2000;
    const grad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
    grad.addColorStop(0, `hsl(${(t * 60) % 360}, 60%, 20%)`);
    grad.addColorStop(0.5, `hsl(${(t * 60 + 120) % 360}, 70%, 30%)`);
    grad.addColorStop(1, `hsl(${(t * 60 + 240) % 360}, 60%, 20%)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);

    this.effects.render(ctx, { x: 0, y: 0 }, canvasW, canvasH);

    for (const s of this.snowflakes) {
      ctx.fillStyle = `rgba(255,255,255,${s.opacity * 0.5})`;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }

    ctx.save();
    ctx.textAlign = 'center';

    // 动画标题
    ctx.shadowColor = '#FFD700';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 36px monospace';
    ctx.fillText('🎉 通关！', canvasW / 2, canvasH / 2 - 80);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#FFF';
    ctx.font = '18px monospace';
    ctx.fillText('🎊 恭喜通关全部100关！你是真正的冰晶英雄！', canvasW / 2, canvasH / 2 - 40);

    const data = this.save.load();
    ctx.font = '14px monospace';
    ctx.fillStyle = '#FFD700';
    ctx.fillText(`🪙 金币总计: ${data.totalCoins || 0}`, canvasW / 2, canvasH / 2);
    ctx.fillStyle = '#6BCEFF';
    ctx.fillText(`🏆 成就: ${this.achievements.getUnlockedCount()}/${this.achievements.getTotalCount()}`, canvasW / 2, canvasH / 2 + 25);

    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '13px monospace';
    ctx.fillText('点击返回菜单', canvasW / 2, canvasH / 2 + 70);

    ctx.restore();
  }

  startGame(levelId) {
    this.currentLevelId = levelId;
    const levelData = getLevelData(levelId);
    if (!levelData) return;

    this.state = STATE.PLAYING;
    const activeSkin = this.save.getActiveSkin();
    this.penguin = new Penguin(
      levelData.spawn.x, levelData.spawn.y
    );
    this.penguin.setSkin(activeSkin);
    this.level = new Level(levelData);
    this.projectiles = [];
    this.gameTime = 0;
    this.deathCount = 0;
    this.fishCollected = 0;
    this.crystalsCollected = 0;
    this.coinsCollected = 0;
    this.effects.clear();
    this.hurtFlash = 0;
    this.lcButtons = [];

    // Boss初始化
    this.boss = null;
    this.bossHits = 0;
    this.bossHitCooldown = 0;

    // Boss关: 每10关的末尾 (10, 20, 30, ..., 100)
    if (levelId % 10 === 0) {
      const bossSpeed = 50 + levelId * 0.5;
      const bossShootInterval = Math.max(1.0, 3.0 - levelId * 0.02);
      const bossHealth = 3 + Math.floor(levelId / 30);
      this.boss = {
        x: 18 * TILE_PX, y: (levelData.height - 8) * TILE_PX,
        width: 32, height: 28, pixelW: 64, pixelH: 56,
        vx: bossSpeed * (Math.random() > 0.5 ? 1 : -1), vy: 0,
        health: bossHealth, maxHealth: bossHealth, alive: true,
        projectiles: [], shootTimer: 0, shootInterval: bossShootInterval,
      };
    }

    // 创建敌人实例
    this.enemyInstances = [];
    for (const edata of this.level.enemies) {
      this.enemyInstances.push(new Enemy(edata.x, edata.y, edata.name));
    }

    // 创建NPC实例
    this.npcInstances = [];
    for (const ndata of this.level.npcs) {
      this.npcInstances.push(new NPC(ndata.x, ndata.y, ndata.name, ndata.dialogue));
    }

    if (this.showGuide) {
      this.guideTimer = 0;
      this.guideAlpha = 1;
    }

    if (this.save.isFirstPlay()) {
      this.save.markFirstPlayDone();
    }

    this.updateCamera();
  }

  restartGame() {
    this.startGame(this.currentLevelId);
  }

  // ===== 主循环 =====
  loop() {
    this.update();
    this.render();
    requestAnimationFrame(this.loop.bind(this));
  }

  update() {
    const now = Date.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    // 雪花
    for (const s of this.snowflakes) {
      s.y += s.speedY * dt;
      s.x += s.speedX * dt;
      if (s.y > canvasH) { s.y = -5; s.x = Math.random() * canvasW; }
      if (s.x < 0) s.x += canvasW;
      if (s.x > canvasW) s.x -= canvasW;
    }

    this.effects.update(dt);
    this.achievements.update(dt);
    if (this.hurtFlash > 0) this.hurtFlash -= dt * 3;

    // 引导定时
    if (this.showGuide && this.state === STATE.PLAYING) {
      this.guideTimer += dt;
      if (this.guideTimer > 6) this.guideAlpha = Math.max(0, this.guideAlpha - dt);
      if (this.guideTimer > 8) this.showGuide = false;
    }

    if (this.state === STATE.MENU) {
      this.menuAlpha = Math.min(1, this.menuAlpha + dt * 2);
      this.menuTitleY += (80 - this.menuTitleY) * 3 * dt;
    } else if (this.state === STATE.PLAYING) {
      this.updateGame(dt);
    } else if (this.state === STATE.VICTORY) {
      this.effects.update(dt);
      if (Math.random() < 0.5) this.effects.spawnVictoryParticle(canvasW, canvasH);
    }
  }

  updateGame(dt) {
    this.gameTime += dt;
    this.penguin.update(dt, this.input, this.level);
    this.level.checkCollision(this.penguin);

    // 温度
    this.penguin.temperature -= 0.5 * dt;
    if (this.penguin.temperature <= 0) this.penguin.temperature = 30;

    if (this.bossHitCooldown > 0) this.bossHitCooldown -= dt;

    // === 收集品 ===
    const px = this.penguin.x + this.penguin.width * PIXEL_SCALE / 2;
    const py = this.penguin.y + this.penguin.height * PIXEL_SCALE / 2;

    for (const c of this.level.collectibles) {
      if (c.collected) continue;
      const cxW = c.x * TILE_PX;
      const cyW = c.y * TILE_PX;
      if (Math.abs(px - cxW) < 24 && Math.abs(py - cyW) < 24) {
        c.collected = true;
        if (c.type === 'fish') {
          this.fishCollected++;
          this.penguin.temperature = Math.min(this.penguin.maxTemp, this.penguin.temperature + 5);
          this.effects.addFloatText(cxW, cyW, '+1 🐟', '#FF9F43');
          this.audio.playCollect('fish');
        } else if (c.type === 'crystal') {
          this.crystalsCollected++;
          this.effects.addFloatText(cxW, cyW, '+1 💎', '#6BCEFF');
          this.effects.flashScreen('#FFFFFF');
          this.effects.emitParticles(cxW, cyW, 8, '#6BCEFF', 60, 0.8);
          this.audio.playCollect('crystal');
          if (this.level.allCrystalsCollected()) {
            this.level.goalActive = true;
            this.effects.flashScreen('#FFD700');
            console.log('[关卡] 所有冰晶收集完毕！终点激活！');
          }
        } else if (c.type === 'coin') {
          this.coinsCollected++;
          this.effects.addFloatText(cxW, cyW, '+1 🪙', '#FFD700');
          this.effects.emitCoinSparks(cxW, cyW);
          this.audio.playCollect('fish');
        }
      }
    }

    // === 冰冻弹 ===
    const proj = this.penguin.getFreezeProjectile();
    if (proj) {
      this.projectiles.push(proj);
      this.audio.playFreeze();
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.lifetime -= dt;
      let hit = false;

      // Boss碰撞
      if (this.boss && this.boss.alive) {
        const bb = { x: this.boss.x, y: this.boss.y - this.boss.pixelH, w: this.boss.pixelW, h: this.boss.pixelH };
        if (p.x < bb.x + bb.w && p.x + 12 > bb.x && p.y < bb.y + bb.h && p.y + 12 > bb.y) {
          if (this.bossHitCooldown <= 0) {
            this.bossHits++;
            this.bossHitCooldown = 1.0;
            this.effects.emitParticles(p.x, p.y, 12, '#6BCEFF', 80, 1);
            this.effects.flashScreen('#6BCEFF');
            this.audio.playEnemyFreeze();
            if (this.bossHits >= this.boss.maxHealth) {
              this.boss.alive = false;
              this.effects.emitParticles(this.boss.x + this.boss.pixelW/2, this.boss.y - this.boss.pixelH/2, 30, '#FFD700', 150, 2);
              this.effects.flashScreen('#FFD700');
              this.level.goalActive = true;
            }
          }
          hit = true;
        }
      }

      // 机关门
      if (!hit && this.level) {
        const ptx = Math.floor(p.x / TILE_PX);
        const pty = Math.floor(p.y / TILE_PX);
        if (this.level.openDoor(ptx, pty)) {
          this.effects.emitParticles(p.x, p.y, 8, '#D4A574', 50, 0.5);
          this.audio.playFreeze();
          hit = true;
        }
      }

      // 普通敌人
      if (!hit) {
        for (const enemy of this.enemyInstances) {
          if (!enemy.alive) continue;
          const b = enemy.getBounds();
          if (p.x < b.x + b.w && p.x + 12 > b.x && p.y < b.y + b.h && p.y + 12 > b.y) {
            enemy.freeze(3.0);
            hit = true;
            this.achievements.recordEnemyFrozen();
            this.audio.playEnemyFreeze();
            this.effects.emitParticles(p.x, p.y, 6, '#6BCEFF', 50, 0.5);
            break;
          }
        }
      }

      if (!hit && this.level && this.level.isWater(p.x, p.y)) {
        this.level.freezeWater(p.x, p.y);
        this.effects.emitParticles(p.x, p.y, 10, '#B8D4E3', 40, 0.6);
        this.achievements.recordFrozeWater();
        hit = true;
      }

      if (hit || p.lifetime <= 0) this.projectiles.splice(i, 1);
    }

    // === 敌人更新 ===
    for (const enemy of this.enemyInstances) {
      enemy.update(dt, this.level);

      // 碰撞伤害
      if (enemy.alive && enemy.frozen <= 0) {
        const b = enemy.getBounds();
        const pw = this.penguin.width * PIXEL_SCALE;
        const ph = this.penguin.height * PIXEL_SCALE;
        if (this.penguin.x < b.x + b.w && this.penguin.x + pw > b.x &&
            this.penguin.y < b.y + b.h && this.penguin.y + ph > b.y) {
          const hurt = this.penguin.hurt(1);
          if (hurt) {
            this.hurtFlash = 1;
            this.audio.playHurt();
            this.effects.emitParticles(this.penguin.x + pw / 2, this.penguin.y + ph / 2, 5, '#FF6B6B', 40, 0.5);
          }
        }
      }

      // 踩踏冻住的敌人
      if (enemy.alive && enemy.frozen > 0) {
        const b = enemy.getBounds();
        const pw = this.penguin.width * PIXEL_SCALE;
        const ph = this.penguin.height * PIXEL_SCALE;
        const pBot = this.penguin.y + ph;
        if (this.penguin.x < b.x + b.w && this.penguin.x + pw > b.x &&
            pBot > b.y && pBot < b.y + b.h / 2 && this.penguin.vy > 0) {
          enemy.kill();
          this.effects.emitParticles(b.x + b.w / 2, b.y + b.h / 2, 12, '#6BCEFF', 80, 1);
          this.audio.playEnemyDefeat();
          this.achievements.recordStomp();
          this.penguin.vy = -200;
        }
      }
    }

    // === Boss AI ===
    if (this.boss && this.boss.alive) { this._updateBoss(dt); }

    // === NPC ===
    for (const npc of this.npcInstances) {
      const npx = this.penguin.x + this.penguin.width * PIXEL_SCALE / 2;
      const npy = this.penguin.y + this.penguin.height * PIXEL_SCALE;
      npc.update(dt, npx, npy);
    }

    // === 终点 ===
    if (this.level.checkGoal(px, py)) {
      this.completeLevel();
      return;
    }

    this.updateCamera();

    // 死亡
    if (this.penguin.health <= 0) {
      this.deathCount++;
      this.audio.playDeath();
      this.effects.emitSnowBurst(this.penguin.x + 16, this.penguin.y + 20, 30);
      this.state = STATE.GAME_OVER;
    }
  }

  updateCamera() {
    this.camera.x = this.penguin.x - canvasW / 4;
    this.camera.y = this.penguin.y - canvasH / 3;
    if (this.level) {
      const lw = this.level.width * TILE_PX;
      const lh = this.level.height * TILE_PX;
      this.camera.x = Math.max(0, Math.min(this.camera.x, lw - canvasW));
      this.camera.y = Math.max(0, Math.min(this.camera.y, lh - canvasH));
    }
  }

  completeLevel() {
    const time = this.gameTime;
    const totalCrystals = this.level.getCrystalCount();
    const totalFish = this.level.getFishCount();
    const fishPct = totalFish > 0 ? this.fishCollected / totalFish : 0;

    let rating = 'C';
    if (this.crystalsCollected >= totalCrystals && fishPct >= 0.8 && time < 120) rating = 'S';
    else if (this.crystalsCollected >= totalCrystals && fishPct >= 0.5) rating = 'A';
    else if (this.crystalsCollected >= totalCrystals) rating = 'B';

    // 更新成就上下文
    if (rating === 'S') this.achievements.recordSRank();
    if (time < 120) this.achievements.recordSpeedRun(true);
    if (this.deathCount === 0) this.achievements.recordPerfectRun(true);
    if (totalFish > 0 && this.fishCollected >= totalFish) this.achievements.recordGotAllFish(true);
    this.achievements.ctx.totalDeaths = (this.save.load().totalDeaths || 0) + this.deathCount;
    this.achievements.ctx.completedLevels = this.save.load().completedLevels || [];
    if (!this.achievements.ctx.completedLevels.includes(this.currentLevelId))
      this.achievements.ctx.completedLevels.push(this.currentLevelId);

    // 保存（含金币）
    this.save.completeLevel(this.currentLevelId, time, this.crystalsCollected, this.fishCollected, this.deathCount, this.coinsCollected);
    if (this.currentLevelId + 1 <= getTotalLevels()) {
      this.save.unlockLevel(this.currentLevelId + 1);
    }

    // 检查成就
    const newAch = this.achievements.checkAll();
    for (const ach of newAch) this.effects.addAchievementBanner(ach);

    this.audio.playLevelComplete();
    this.state = STATE.LEVEL_COMPLETE;
  }

  // ===== 渲染 =====
  render() {
    ctx.clearRect(0, 0, canvasW, canvasH);
    ctx.imageSmoothingEnabled = false;

    if (this.state === STATE.MENU) this.renderMenu();
    else if (this.state === STATE.ACHIEVEMENTS) this.renderAchievementsPage();
    else if (this.state === STATE.SHOP) this.renderShop();
    else if (this.state === STATE.PLAYING || this.state === STATE.GAME_OVER) {
      this.renderGame();
      if (this.state === STATE.PLAYING) this.renderGuide();
      if (this.state === STATE.GAME_OVER) this.renderGameOver();
    } else if (this.state === STATE.LEVEL_COMPLETE) {
      this.renderGame();
      this.renderLevelComplete();
    } else if (this.state === STATE.VICTORY) {
      this.renderVictory();
    }
  }

  renderMenu() {
    const grad = ctx.createLinearGradient(0, 0, 0, canvasH);
    grad.addColorStop(0, '#0a0e27');
    grad.addColorStop(0.4, '#1a1a5e');
    grad.addColorStop(0.7, '#2d3a8c');
    grad.addColorStop(0.85, '#4a6fa5');
    grad.addColorStop(1, '#8bbbd0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);

    ctx.save();
    ctx.globalAlpha = 0.12;
    const t = Date.now() / 3000;
    ['#7bed9f', '#6ba3c7', '#f39c12'].forEach((c, i) => {
      ctx.beginPath();
      ctx.strokeStyle = c;
      ctx.lineWidth = 3;
      for (let x = 0; x < canvasW; x += 4) {
        const y = 60 + i * 30 + Math.sin(x / 80 + t + i) * 25;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
    ctx.restore();

    for (const s of this.snowflakes) {
      ctx.fillStyle = `rgba(255,255,255,${s.opacity})`;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }

    ctx.fillStyle = '#E8F4F8';
    ctx.fillRect(0, canvasH - 100, canvasW, 100);
    ctx.fillStyle = '#FFF';
    ctx.fillRect(0, canvasH - 100, canvasW, 3);
    ctx.fillStyle = '#B8D4E3';
    ctx.fillRect(0, canvasH - 97, canvasW, 2);

    this.drawMenuPenguin(canvasW / 2 - 16, this.menuTitleY + 50);

    ctx.save();
    ctx.globalAlpha = this.menuAlpha;
    ctx.fillStyle = '#FF9F43';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 8;
    ctx.fillText('🐧 冰晶冒险', canvasW / 2, this.menuTitleY + 10);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#B8D4E3';
    ctx.font = '13px monospace';
    ctx.fillText('Pixel Penguin Adventure', canvasW / 2, this.menuTitleY + 40);

    const btnW = 200, btnH = 54;
    const btnX = canvasW / 2 - btnW / 2;
    const btnY = canvasH / 2 + 100;
    ctx.fillStyle = '#FF9F43';
    roundRect(ctx, btnX, btnY, btnW, btnH, 8);
    ctx.fill();
    ctx.fillStyle = '#FFB74D';
    ctx.fillRect(btnX + 2, btnY + 2, btnW - 4, 4);
    ctx.strokeStyle = '#FFF';
    ctx.lineWidth = 2;
    roundRect(ctx, btnX, btnY, btnW, btnH, 8);
    ctx.stroke();
    ctx.fillStyle = '#FFF';
    ctx.font = 'bold 20px monospace';
    this.menuButtons = [];

    ctx.fillStyle = '#FF9F43';
    roundRect(ctx, btnX, btnY, btnW, btnH, 8); ctx.fill();
    ctx.fillStyle = '#FFB74D'; ctx.fillRect(btnX + 2, btnY + 2, btnW - 4, 4);
    ctx.strokeStyle = '#FFF'; ctx.lineWidth = 2; roundRect(ctx, btnX, btnY, btnW, btnH, 8); ctx.stroke();
    ctx.fillStyle = '#FFF'; ctx.font = 'bold 20px monospace'; ctx.textAlign = 'center';
    const saveData = this.save.load();
    const nextLevel = saveData.unlockedLevels.length > 0 ? Math.max(...saveData.unlockedLevels) : 1;
    const btnLabel = saveData.firstPlay ? '开始冒险 ▶' : `继续冒险 ▶  关卡 ${nextLevel}/${getTotalLevels()}`;
    ctx.fillText(btnLabel, canvasW / 2, btnY + btnH / 2);
    this.menuButtons.push({ id: 'start', x: btnX, y: btnY, w: btnW, h: btnH });

    // 成就按钮
    const achBtnY = btnY + btnH + 14;
    ctx.fillStyle = '#4A90D9';
    roundRect(ctx, btnX, achBtnY, btnW, 36, 6); ctx.fill();
    ctx.fillStyle = '#FFF'; ctx.font = 'bold 14px monospace';
    const achCount = this.achievements.getUnlockedCount();
    ctx.fillText(`🏆 成就 ${achCount}/${this.achievements.getTotalCount()}`, canvasW / 2, achBtnY + 20);
    this.menuButtons.push({ id: 'achievements', x: btnX, y: achBtnY, w: btnW, h: 36 });

    // 商店按钮
    const shopBtnY = achBtnY + 44;
    ctx.fillStyle = '#FFD700';
    roundRect(ctx, btnX, shopBtnY, btnW, 36, 6); ctx.fill();
    ctx.fillStyle = '#1A1A2E'; ctx.font = 'bold 14px monospace';
    ctx.fillText(`🛒 商店  🪙${saveData.coins || 0}`, canvasW / 2, shopBtnY + 20);
    this.menuButtons.push({ id: 'shop', x: btnX, y: shopBtnY, w: btnW, h: 36 });

    // 新游戏（随机地图）按钮
    if (!saveData.firstPlay) {
      const newBtnY = shopBtnY + 44;
      ctx.fillStyle = '#7BED9F';
      roundRect(ctx, btnX, newBtnY, btnW, 36, 6); ctx.fill();
      ctx.fillStyle = '#1A1A2E'; ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('🎲 新地图冒险', canvasW / 2, newBtnY + 20);
      this.menuButtons.push({ id: 'newgame', x: btnX, y: newBtnY, w: btnW, h: 36 });
    }
    ctx.restore();
  }

  drawMenuPenguin(x, y) {
    const S = 2;
    ctx.fillStyle = '#1A1A2E';
    ctx.fillRect(x + 2*S, y, 12*S, 8*S);
    ctx.fillStyle = '#FFF';
    ctx.fillRect(x + 4*S, y + 4*S, 8*S, 5*S);
    ctx.fillRect(x + 4*S, y + S, 2*S, 2*S);
    ctx.fillRect(x + 10*S, y + S, 2*S, 2*S);
    ctx.fillStyle = '#FF9F43';
    ctx.fillRect(x + 6*S, y + 3*S, 4*S, S);
    ctx.fillRect(x + 4*S, y + 9*S, 3*S, S);
    ctx.fillRect(x + 9*S, y + 9*S, 3*S, S);
  }

  renderGame() {
    const grad = ctx.createLinearGradient(0, 0, 0, canvasH);
    grad.addColorStop(0, '#1a1a5e');
    grad.addColorStop(1, '#8bbbd0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);

    ctx.save();
    ctx.globalAlpha = 0.2;
    for (const s of this.snowflakes) {
      ctx.fillStyle = '#FFF';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.restore();

    if (this.level) this.level.render(ctx, this.camera);

    for (const enemy of this.enemyInstances) {
      enemy.render(ctx, this.camera);
    }

    for (const npc of this.npcInstances) {
      npc.render(ctx, this.camera);
    }

    ctx.fillStyle = '#6BCEFF';
    for (const p of this.projectiles) {
      const prx = p.x - this.camera.x;
      const pry = p.y - this.camera.y;
      ctx.fillRect(prx, pry, 12, 12);
      ctx.fillStyle = 'rgba(107,206,255,0.5)';
      ctx.fillRect(prx - 2, pry - 2, 16, 16);
      ctx.fillStyle = '#6BCEFF';
    }

    if (this.penguin) this.penguin.render(ctx, this.camera);

    // Boss渲染
    if (this.boss && this.boss.alive) this._renderBoss(ctx, this.camera);

    this.effects.render(ctx, this.camera, canvasW, canvasH);

    if (this.hurtFlash > 0) {
      ctx.save();
      ctx.globalAlpha = this.hurtFlash * 0.25;
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.restore();
    }

    for (const npc of this.npcInstances) {
      npc.renderDialogue(ctx, this.camera);
    }

    this.input.renderVirtualButtons(ctx);
    this.renderHUD();
  }

  renderGuide() {
    if (!this.showGuide || this.guideAlpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = this.guideAlpha;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, canvasH / 2 - 40, canvasW, 80);
    ctx.fillStyle = '#FFF';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('← → 移动', canvasW * 0.22, canvasH / 2 - 12);
    ctx.fillText('▲ 跳跃', canvasW * 0.78, canvasH / 2 - 12);
    ctx.fillText('❄ 冰冻', canvasW * 0.50, canvasH / 2 - 12);
    ctx.fillText('收集所有💎到达终点🏁', canvasW / 2, canvasH / 2 + 18);
    ctx.fillStyle = '#FF9F43';
    ctx.font = '10px monospace';
    ctx.fillText('（8秒后自动消失）', canvasW / 2, canvasH / 2 + 36);
    ctx.restore();
  }

  renderHUD() {
    const p = this.penguin;
    if (!p || !this.level) return;
    const S = PIXEL_SCALE;

    // 生命值背景
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, 8, 8, 155, 56, 6);
    ctx.fill();

    for (let i = 0; i < p.maxHealth; i++) {
      const hx = 14 + i * 24;
      ctx.fillStyle = i < p.health ? '#FF6B6B' : '#444';
      ctx.fillRect(hx, 14, 20, 16);
      if (i < p.health) {
        ctx.fillStyle = '#FF9F9F';
        ctx.fillRect(hx, 14, 20, 4);
      }
    }

    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(12, 36, 127, 16);
    const tempW = Math.max(0, (p.temperature / p.maxTemp) * 123);
    ctx.fillStyle = p.temperature > 50 ? '#4A90D9' : p.temperature > 25 ? '#F39C12' : '#FF6B6B';
    ctx.fillRect(14, 38, tempW, 12);
    ctx.fillStyle = '#FFF';
    ctx.font = '18px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('❄️', 14, 48);

    // 收集品计数
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, canvasW - 120, 8, 112, 28, 6);
    ctx.fill();
    ctx.fillStyle = '#6BCEFF';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('💎', canvasW - 115, 30);
    ctx.fillStyle = '#FFF';
    ctx.font = '16px monospace';
    ctx.fillText(`${this.crystalsCollected}/${this.level.getCrystalCount()}`, canvasW - 90, 30);
    ctx.fillStyle = '#FF9F43';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🐟', canvasW - 55, 30);
    ctx.fillStyle = '#FFF';
    ctx.font = '16px monospace';
    ctx.fillText(`${this.fishCollected}`, canvasW - 34, 30);

    // 冰冻技能图标
    if (p.canFreeze) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRect(ctx, canvasW - 52, 52, 42, 42, 6);
      ctx.fill();
      if (p.freezeCooldown <= 0) {
        ctx.fillStyle = '#6BCEFF';
        roundRect(ctx, canvasW - 48, 56, 34, 34, 4);
        ctx.fill();
      } else {
        ctx.fillStyle = '#333';
        roundRect(ctx, canvasW - 48, 56, 34, 34, 4);
        ctx.fill();
        ctx.fillStyle = '#6BCEFF';
        const cdH = 34 * (1 - p.freezeCooldown / 2);
        ctx.fillRect(canvasW - 48, 56 + 34 - cdH, 34, cdH);
      }
      ctx.fillStyle = '#FFF';
      ctx.font = '20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('❄', canvasW - 31, 79);
    }

    // 金币计数
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, canvasW - 120, 38, 112, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('🪙', canvasW - 115, 56);
    ctx.fillStyle = '#FFF';
    ctx.font = '14px monospace';
    ctx.fillText(`${this.coinsCollected}/${this.level.getCoinCount()}`, canvasW - 90, 56);

    // 关卡名+时间
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    roundRect(ctx, canvasW / 2 - 70, 68, 140, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#FFF';
    ctx.font = '14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`第${this.currentLevelId}关 ${this.level.name.split(' - ')[0]}`, canvasW / 2, 78);
    const min = Math.floor(this.gameTime / 60);
    const sec = Math.floor(this.gameTime % 60);
    ctx.fillText(`${min}:${sec.toString().padStart(2, '0')}`, canvasW / 2, 94);

    // Boss血条
    if (this.boss && this.boss.alive) {
      const bw = 200, bh = 16;
      const bx = canvasW / 2 - bw / 2;
      const by = 94;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      roundRect(ctx, bx - 4, by - 4, bw + 8, bh + 22, 4);
      ctx.fill();
      ctx.fillStyle = '#FFF';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('🧊 冰巨人', canvasW / 2, by + 8);
      ctx.fillStyle = '#333';
      ctx.fillRect(bx, by + 12, bw, bh);
      ctx.fillStyle = '#FF6B6B';
      ctx.fillRect(bx, by + 12, bw * (this.boss.health / this.boss.maxHealth), bh);
      ctx.strokeStyle = '#FFF';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by + 12, bw, bh);
    }

    // 成就横幅
    this.achievements.renderBanner(ctx, canvasW);
  }

  renderGameOver() {
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(0, 0, canvasW, canvasH);
    for (const s of this.snowflakes) {
      ctx.fillStyle = `rgba(255,255,255,${s.opacity * 0.5})`;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    this.effects.render(ctx, this.camera, canvasW, canvasH);

    ctx.fillStyle = '#FF6B6B';
    ctx.font = 'bold 36px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('游戏结束', canvasW / 2, canvasH / 2 - 30);
    ctx.fillStyle = '#FFF';
    ctx.font = '14px monospace';
    ctx.fillText(`死亡次数: ${this.deathCount}`, canvasW / 2, canvasH / 2 + 15);
    ctx.fillText('点击重新开始', canvasW / 2, canvasH / 2 + 50);
  }

  renderLevelComplete() {
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(0, 0, canvasW, canvasH);

    const cx = canvasW / 2, cy = canvasH / 2;
    const pw = 260, ph = 260;
    const px = cx - pw / 2, py = cy - ph / 2;

    ctx.fillStyle = 'rgba(26,26,94,0.95)';
    roundRect(ctx, px, py, pw, ph, 12);
    ctx.fill();
    ctx.strokeStyle = '#FFD700';
    ctx.lineWidth = 3;
    roundRect(ctx, px, py, pw, ph, 12);
    ctx.stroke();

    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('🎉 关卡完成！', cx, py + 32);

    ctx.fillStyle = '#FFF';
    ctx.font = '12px monospace';
    ctx.fillText(this.level.name, cx, py + 52);

    // 评级
    const time = this.gameTime;
    const min = Math.floor(time / 60);
    const sec = Math.floor(time % 60);
    const totalCrystals = this.level.getCrystalCount();
    const totalFish = this.level.getFishCount();
    const fishPct = totalFish > 0 ? this.fishCollected / totalFish : 0;

    let rating = 'C';
    if (this.crystalsCollected >= totalCrystals && fishPct >= 0.8 && time < 120) rating = 'S';
    else if (this.crystalsCollected >= totalCrystals && fishPct >= 0.5) rating = 'A';
    else if (this.crystalsCollected >= totalCrystals) rating = 'B';

    const ratingColors = { S: '#FFD700', A: '#FF9F43', B: '#7BED9F', C: '#B8D4E3' };
    ctx.fillStyle = ratingColors[rating];
    ctx.font = 'bold 48px monospace';
    ctx.fillText(rating, cx, py + 110);

    // 统计
    ctx.fillStyle = '#FFF';
    ctx.font = '14px monospace';
    ctx.textAlign = 'left';
    const sx = px + 30;
    ctx.fillText(`⏱ 时间: ${min}:${sec.toString().padStart(2, '0')}`, sx, py + 140);
    ctx.fillText(`💎 冰晶: ${this.crystalsCollected}/${totalCrystals}`, sx, py + 160);
    ctx.fillText(`🐟 鱼: ${this.fishCollected}/${totalFish}`, sx, py + 180);
    ctx.fillText(`💀 死亡: ${this.deathCount}`, sx, py + 200);

    // 下一关按钮
    const totalLevels = getTotalLevels();
    const hasNext = this.currentLevelId < totalLevels;
    ctx.fillStyle = '#FF9F43';
    roundRect(ctx, cx - 80, py + 215, 160, 32, 6);
    ctx.fill();
    ctx.fillStyle = '#FFF';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(hasNext ? '▶ 下一关' : '🏆 通关！', cx, py + 235);

    // 存储按钮
    this.lcButtons = [{ id: hasNext ? 'next' : 'finish', x: cx - 80, y: py + 215, w: 160, h: 32 }];
  }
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

// ========== 启动 ==========
const game = new Game();
game.init();
game.loop();
