/**
 * 音频管理器
 * 当前版本：基于log的事件系统（无实际音频文件时使用）
 * 当实际音频文件就绪后，取消事件log，启用实际音频播放
 */

const USE_LOG = true; // 设为false时使用真实音频

class AudioManager {
  constructor() {
    this.sounds = {};
    this.bgm = null;
    this.bgmPlaying = false;
    this.muted = false;
    this.sfxEnabled = true;
  }

  // === 事件音频接口 ===
  playJump() {
    if (!this.sfxEnabled) return;
    if (USE_LOG) {
      console.log('[🎵 音效] 跳跃');
    } else {
      this.play('jump');
    }
  }

  playCollect(itemType) {
    if (!this.sfxEnabled) return;
    if (USE_LOG) {
      console.log(`[🎵 音效] 收集: ${itemType}`);
    } else {
      this.play(itemType === 'crystal' ? 'crystal' : 'fish');
    }
  }

  playHurt() {
    if (!this.sfxEnabled) return;
    if (USE_LOG) {
      console.log('[🎵 音效] 受伤');
    } else {
      this.play('hurt');
    }
  }

  playFreeze() {
    if (!this.sfxEnabled) return;
    if (USE_LOG) {
      console.log('[🎵 音效] 冰冻攻击');
    } else {
      this.play('freeze');
    }
  }

  playEnemyFreeze() {
    if (!this.sfxEnabled) return;
    if (USE_LOG) {
      console.log('[🎵 音效] 敌人被冻住');
    } else {
      this.play('enemy_freeze');
    }
  }

  playEnemyDefeat() {
    if (!this.sfxEnabled) return;
    if (USE_LOG) {
      console.log('[🎵 音效] 敌人被击败');
    } else {
      this.play('enemy_defeat');
    }
  }

  playDeath() {
    if (!this.sfxEnabled) return;
    if (USE_LOG) {
      console.log('[🎵 音效] 企鹅死亡');
    } else {
      this.play('death');
    }
  }

  playLevelComplete() {
    if (!this.sfxEnabled) return;
    if (USE_LOG) {
      console.log('[🎵 音效] 关卡完成！');
    } else {
      this.play('level_complete');
    }
  }

  playDialogue() {
    if (!this.sfxEnabled) return;
    if (USE_LOG) {
      console.log('[🎵 音效] 对话显示');
    } else {
      this.play('dialogue');
    }
  }

  playUI() {
    if (!this.sfxEnabled) return;
    if (USE_LOG) {
      console.log('[🎵 音效] UI点击');
    } else {
      this.play('ui');
    }
  }

  // === 通用音频接口 ===
  loadSound(name, src) {
    try {
      const audio = wx.createInnerAudioContext();
      audio.src = src;
      this.sounds[name] = audio;
    } catch (e) {
      console.warn('音频加载失败:', name, e);
    }
  }

  play(name, loop) {
    if (this.muted) return;
    const sound = this.sounds[name];
    if (sound) { sound.loop = !!loop; sound.play(); }
  }

  stop(name) {
    const sound = this.sounds[name];
    if (sound) sound.stop();
  }

  playBGM(name) {
    if (this.bgm) this.bgm.stop();
    this.bgm = this.sounds[name];
    if (this.bgm && !this.muted) {
      this.bgm.loop = true;
      this.bgm.play();
      this.bgmPlaying = true;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.bgm) this.bgm.pause();
    else if (!this.muted && this.bgmPlaying) this.bgm.play();
  }

  toggleSFX() {
    this.sfxEnabled = !this.sfxEnabled;
  }
}

module.exports = { AudioManager };
