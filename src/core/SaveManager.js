/**
 * 存档管理器 - 关卡解锁进度、金币、皮肤、成就保存和读取
 */

class SaveManager {
  constructor() {
    this.saveKey = 'pixel_penguin_save';
  }

  load() {
    try {
      const raw = wx.getStorageSync(this.saveKey);
      if (raw) {
        const data = JSON.parse(raw);
        return { ...this.defaultData(), ...data };
      }
      return this.defaultData();
    } catch (e) {
      return this.defaultData();
    }
  }

  save(data) {
    try {
      wx.setStorageSync(this.saveKey, JSON.stringify(data));
      console.log('[存档] 已保存');
      return true;
    } catch (e) {
      console.error('[存档] 保存失败:', e);
      return false;
    }
  }

  reset() {
    try {
      wx.removeStorageSync(this.saveKey);
      console.log('[存档] 已重置');
    } catch (e) {}
  }

  defaultData() {
    return {
      // 关卡解锁
      unlockedLevels: [1],
      completedLevels: [],

      // 游戏种子（每次新游戏随机生成，保证每局地图不同）
      gameSeed: Math.floor(Math.random() * 2147483647),

      // 收集统计
      totalFish: 0,
      totalCrystals: 0,
      totalDeaths: 0,
      totalCoins: 0,

      // 最佳成绩
      bestTimes: {},
      bestRatings: {},

      // 首次游玩
      firstPlay: true,

      // 金币
      coins: 0,

      // 皮肤（解锁的皮肤id数组）
      skins: ['default'],
      activeSkin: 'default',

      // 成就
      achievements: [],
      achievementStats: {},

      // 升级
      upgrades: {
        jumpHeight: 0,
        moveSpeed: 0,
        tempMax: 0,
        freezeDuration: 0
      },

      // 装备
      equipment: {
        scarf: false,
        goggles: false,
        skates: false
      },

      // 设置
      settings: {
        musicVolume: 0.8,
        sfxVolume: 1.0,
        showGuide: true
      }
    };
  }

  // === 便捷方法 ===

  getSaveData() {
    return this.load();
  }

  unlockLevel(levelId) {
    const data = this.load();
    if (!data.unlockedLevels.includes(levelId)) {
      data.unlockedLevels.push(levelId);
      this.save(data);
      console.log(`[存档] 解锁关卡 ${levelId}`);
    }
  }

  completeLevel(levelId, time, crystals, fish, deaths, coins) {
    const data = this.load();

    if (!data.completedLevels.includes(levelId)) {
      data.completedLevels.push(levelId);
      this.unlockLevel(levelId + 1);
    }

    data.totalCrystals += crystals;
    data.totalFish += fish;
    if (deaths) data.totalDeaths += deaths;

    // 金币
    if (coins) {
      data.coins = (data.coins || 0) + coins;
      data.totalCoins = (data.totalCoins || 0) + coins;
    }

    if (!data.bestTimes[levelId] || time < data.bestTimes[levelId]) {
      data.bestTimes[levelId] = time;
    }

    this.save(data);
    return data;
  }

  markFirstPlayDone() {
    const data = this.load();
    data.firstPlay = false;
    data.settings.showGuide = false;
    this.save(data);
  }

  isFirstPlay() {
    const data = this.load();
    return data.firstPlay;
  }

  shouldShowGuide() {
    const data = this.load();
    return data.settings.showGuide !== false;
  }

  // === 金币/皮肤 ===

  addCoins(amount) {
    const data = this.load();
    data.coins = (data.coins || 0) + amount;
    this.save(data);
    return data.coins;
  }

  spendCoins(amount) {
    const data = this.load();
    if ((data.coins || 0) >= amount) {
      data.coins -= amount;
      this.save(data);
      return true;
    }
    return false;
  }

  unlockSkin(skinId) {
    const data = this.load();
    if (!data.skins) data.skins = ['default'];
    if (!data.skins.includes(skinId)) {
      data.skins.push(skinId);
      this.save(data);
    }
  }

  setActiveSkin(skinId) {
    const data = this.load();
    data.activeSkin = skinId;
    this.save(data);
  }

  getActiveSkin() {
    const data = this.load();
    return data.activeSkin || 'default';
  }
}

module.exports = { SaveManager };
