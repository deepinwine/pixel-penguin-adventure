/**
 * 成就/徽章系统
 *
 * 定义所有成就，检测解锁条件，管理成就通知横幅
 */

const PIXEL_SCALE = 2;

// 成就定义列表
const ACHIEVEMENTS = [
  { id: 'first_adventure', icon: '🥾', name: '初次冒险', desc: '完成第1关', check: (ctx) => ctx.completedLevels.includes(1) },
  { id: 'freeze_master',   icon: '🧊', name: '冰冻大师', desc: '冻住10个敌人', check: (ctx) => ctx.enemiesFrozen >= 10 },
  { id: 'fish_collector',  icon: '🐟', name: '钓鱼达人', desc: '单关收集所有鱼', check: (ctx) => ctx.gotAllFish },
  { id: 'crystal_hunter',  icon: '💎', name: '冰晶猎人', desc: '收集所有冰晶', check: (ctx) => ctx.allCrystalsEver },
  { id: 'speed_runner',    icon: '⚡', name: '速通者', desc: '2分钟内完成一关', check: (ctx) => ctx.speedRun },
  { id: 'perfect_run',     icon: '🎯', name: '完美通关', desc: '一关0死亡', check: (ctx) => ctx.perfectRun },
  { id: 'explorer',        icon: '🏔️', name: '探险家', desc: '完成所有5关', check: (ctx) => ctx.completedLevels.length >= 5 },
  { id: 'double_jump_king',icon: '👟', name: '二段跳王', desc: '累计二段跳50次', check: (ctx) => ctx.doubleJumps >= 50 },
  { id: 'freeze_river',    icon: '❄️', name: '冰冻过河', desc: '用冰冻弹冻住水面过河', check: (ctx) => ctx.frozeWater },
  { id: 'crab_hunter',     icon: '🦀', name: '螃蟹猎手', desc: '踩死5个冻住的敌人', check: (ctx) => ctx.stomps >= 5 },
  { id: 's_rank',          icon: '🌟', name: 'S级评价', desc: '获得一次S评价', check: (ctx) => ctx.gotSRank },
  { id: 'no_death_king',   icon: '🔥', name: '不死金身', desc: '全5关总死亡<3次', check: (ctx) => ctx.completedLevels.length >= 5 && ctx.totalDeaths < 3 },
];

class AchievementManager {
  constructor(saveManager) {
    this.save = saveManager;
    this.achievements = [];
    this.unlockedNow = [];      // 本次会话新解锁的（用于动画）
    this.bannerQueue = [];      // 待显示的横幅队列
    this.currentBanner = null;  // 当前正在显示的横幅
    this.bannerTimer = 0;
    this.bannerAlpha = 0;
    this.bannerState = 'none';  // none | animateIn | show | animateOut

    // 统计上下文（每次关卡结束时更新）
    this.ctx = {
      completedLevels: [],
      enemiesFrozen: 0,
      gotAllFish: false,
      allCrystalsEver: false,
      speedRun: false,
      perfectRun: false,
      doubleJumps: 0,
      frozeWater: false,
      stomps: 0,
      gotSRank: false,
      totalDeaths: 0
    };
  }

  init() {
    const data = this.save.load();
    // 加载已解锁的成就
    this.achievements = (data.achievements || []).map(a => ({ ...a }));
    // 初始化统计上下文（从存档恢复）
    this.ctx.completedLevels = data.completedLevels || [];
    this.ctx.enemiesFrozen = data.achievementStats?.enemiesFrozen || 0;
    this.ctx.doubleJumps = data.achievementStats?.doubleJumps || 0;
    this.ctx.stomps = data.achievementStats?.stomps || 0;
    this.ctx.frozeWater = data.achievementStats?.frozeWater || false;
    this.ctx.totalDeaths = data.totalDeaths || 0;
  }

  // 记录统计事件
  recordEnemyFrozen() {
    this.ctx.enemiesFrozen++;
    this._saveStats();
  }

  recordDoubleJump() {
    this.ctx.doubleJumps++;
    this._saveStats();
  }

  recordStomp() {
    this.ctx.stomps++;
    this._saveStats();
  }

  recordFrozeWater() {
    if (!this.ctx.frozeWater) {
      this.ctx.frozeWater = true;
      this._saveStats();
    }
  }

  recordSpeedRun(completed) {
    if (completed) this.ctx.speedRun = true;
  }

  recordPerfectRun(completed) {
    if (completed) this.ctx.perfectRun = true;
  }

  recordGotAllFish(completed) {
    if (completed) this.ctx.gotAllFish = true;
  }

  recordAllCrystalsEver(completed) {
    if (completed) this.ctx.allCrystalsEver = true;
  }

  recordSRank() {
    this.ctx.gotSRank = true;
  }

  _saveStats() {
    const data = this.save.load();
    if (!data.achievementStats) data.achievementStats = {};
    data.achievementStats.enemiesFrozen = this.ctx.enemiesFrozen;
    data.achievementStats.doubleJumps = this.ctx.doubleJumps;
    data.achievementStats.stomps = this.ctx.stomps;
    data.achievementStats.frozeWater = this.ctx.frozeWater;
    this.save.save(data);
  }

  // 检查所有成就，返回新解锁的
  checkAll() {
    const data = this.save.load();
    const unlocked = data.achievements || [];

    const newlyUnlocked = [];

    for (const ach of ACHIEVEMENTS) {
      // 已经解锁的跳过
      if (unlocked.find(a => a.id === ach.id)) continue;

      // 检查条件
      if (ach.check(this.ctx)) {
        newlyUnlocked.push(ach);
        unlocked.push({ id: ach.id, unlockedAt: Date.now() });
      }
    }

    if (newlyUnlocked.length > 0) {
      data.achievements = unlocked;
      this.save.save(data);
      this.achievements = unlocked;
      this.unlockedNow.push(...newlyUnlocked);
      this.bannerQueue.push(...newlyUnlocked);
    }

    return newlyUnlocked;
  }

  // 是否有横幅正在显示或排队
  hasBanner() {
    return this.currentBanner !== null || this.bannerQueue.length > 0;
  }

  update(dt) {
    if (this.bannerState === 'none' && this.bannerQueue.length > 0) {
      // 开始下一个横幅
      this.currentBanner = this.bannerQueue.shift();
      this.bannerState = 'animateIn';
      this.bannerTimer = 0;
      this.bannerAlpha = 0;
    }

    if (this.bannerState !== 'none') {
      this.bannerTimer += dt;

      if (this.bannerState === 'animateIn') {
        this.bannerAlpha = Math.min(1, this.bannerTimer / 0.4);
        if (this.bannerAlpha >= 1) {
          this.bannerState = 'show';
          this.bannerTimer = 0;
        }
      } else if (this.bannerState === 'show') {
        if (this.bannerTimer > 2.5) {
          this.bannerState = 'animateOut';
          this.bannerTimer = 0;
        }
      } else if (this.bannerState === 'animateOut') {
        this.bannerAlpha = Math.max(0, 1 - this.bannerTimer / 0.5);
        if (this.bannerAlpha <= 0) {
          this.bannerState = 'none';
          this.currentBanner = null;
          this.bannerAlpha = 0;
        }
      }
    }

    // 清理unlockedNow（转给bannerQueue后不需要保留）
    if (!this.hasBanner()) {
      this.unlockedNow = [];
    }
  }

  renderBanner(ctx, canvasW) {
    if (!this.currentBanner || this.bannerState === 'none') return;

    const banner = this.currentBanner;
    const alpha = this.bannerAlpha;
    if (alpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = alpha;

    const bw = 280;
    const bh = 52;
    const bx = canvasW / 2 - bw / 2;

    // 滑入动画：从顶部滑入
    const targetY = 50;
    let by;
    if (this.bannerState === 'animateIn') {
      by = -bh + (targetY + bh) * (this.bannerTimer / 0.4);
    } else if (this.bannerState === 'animateOut') {
      by = targetY - (targetY + bh) * (this.bannerTimer / 0.5);
    } else {
      by = targetY;
    }

    // 背景
    ctx.fillStyle = 'rgba(26,26,94,0.95)';
    ctx.beginPath();
    ctx.moveTo(bx + 12, by);
    ctx.lineTo(bx + bw - 12, by);
    ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + 12);
    ctx.lineTo(bx + bw, by + bh - 12);
    ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - 12, by + bh);
    ctx.lineTo(bx + 12, by + bh);
    ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - 12);
    ctx.lineTo(bx, by + 12);
    ctx.quadraticCurveTo(bx, by, bx + 12, by);
    ctx.closePath();
    ctx.fill();

    // 金色边框
    ctx.strokeStyle = '#FFD700';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 成就图标
    ctx.fillStyle = '#FFF';
    ctx.font = '22px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(banner.icon, bx + 12, by + 32);

    // "成就解锁！" 标签
    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('成就解锁！', bx + 46, by + 18);

    // 成就名称
    ctx.fillStyle = '#FFF';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(banner.name, bx + 46, by + 36);

    // 描述
    ctx.fillStyle = '#B8D4E3';
    ctx.font = '10px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(banner.desc, bx + bw - 10, by + 24);

    ctx.restore();
  }

  // 获取所有成就的状态列表（用于成就页面渲染）
  getAllAchievements() {
    const unlockedIds = new Set(this.achievements.map(a => a.id));
    return ACHIEVEMENTS.map(a => ({
      ...a,
      unlocked: unlockedIds.has(a.id)
    }));
  }

  // 获取已解锁数量
  getUnlockedCount() {
    return this.achievements.length;
  }

  getTotalCount() {
    return ACHIEVEMENTS.length;
  }

  // 重置（开发用）
  clearUnlockedNow() {
    this.unlockedNow = [];
    this.bannerQueue = [];
    this.currentBanner = null;
    this.bannerState = 'none';
    this.bannerAlpha = 0;
  }
}

module.exports = { AchievementManager, ACHIEVEMENTS };
