/**
 * 关卡数据 - 5关地图生成器和实体配置
 */

// 第1关：初始海岸
function generateCoastLevel() {
  const W = 60, H = 25;
  const tiles = Array.from({ length: H }, () => Array(W).fill(0));

  for (let y = H - 4; y < H; y++) for (let x = 0; x < W; x++) tiles[y][x] = 1;
  for (let y = H - 5; y < H; y++) for (let x = 0; x < 3; x++) tiles[y][x] = y < H - 4 ? 0 : 6;
  for (let x = 0; x < 3; x++) tiles[H - 4][x] = 6;

  for (let x = 8; x < 13; x++) tiles[H - 7][x] = 1;
  for (let x = 16; x < 21; x++) tiles[H - 8][x] = 2;
  for (let x = 14; x < 16; x++) tiles[H - 5][x] = 8;
  for (let x = 24; x < 28; x++) tiles[H - 10][x] = 1;
  for (let x = 30; x < 36; x++) tiles[H - 7][x] = 1;
  for (let x = 38; x < 44; x++) tiles[H - 9][x] = 2;
  for (let x = 46; x < 52; x++) tiles[H - 6][x] = 1;
  for (let x = 43; x < 46; x++) tiles[H - 12][x] = 1;
  for (let x = 36; x < 39; x++) tiles[H - 13][x] = 1;

  for (let y = H - 7; y < H - 4; y++) tiles[y][22] = 4;
  tiles[H - 5][34] = 5; tiles[H - 5][35] = 5;
  tiles[H - 4][40] = 13; tiles[H - 4][41] = 13;
  tiles[H - 7][47] = 14; tiles[H - 8][47] = 14; tiles[H - 9][47] = 14;

  return tiles;
}

// 第2关：冰封森林
function generateForestLevel() {
  const W = 70, H = 30;
  const tiles = Array.from({ length: H }, () => Array(W).fill(0));

  for (let y = H - 4; y < H; y++) for (let x = 0; x < W; x++) tiles[y][x] = 1;
  for (let y = H - 5; y < H; y++) for (let x = 0; x < 6; x++) tiles[y][x] = y < H - 4 ? 0 : 6;
  for (let x = 0; x < 6; x++) tiles[H - 4][x] = 6;

  for (let x = 12; x < 14; x++) { for (let y = H - 6; y < H - 4; y++) tiles[y][x] = 8; }
  for (let x = 20; x < 22; x++) { for (let y = H - 8; y < H - 4; y++) tiles[y][x] = 8; }
  for (let x = 28; x < 30; x++) { for (let y = H - 6; y < H - 4; y++) tiles[y][x] = 8; }

  for (let x = 7; x < 11; x++) tiles[H - 6][x] = 1;
  for (let x = 14; x < 18; x++) tiles[H - 9][x] = 2;
  for (let x = 16; x < 19; x++) tiles[H - 7][x] = 1;
  for (let y = H - 10; y < H - 4; y++) tiles[y][23] = 1;
  for (let y = H - 12; y < H - 4; y++) tiles[y][24] = 1;

  for (let x = 25; x < 30; x++) tiles[H - 13][x] = 2;
  for (let x = 32; x < 37; x++) tiles[H - 11][x] = 1;
  for (let x = 31; x < 33; x++) tiles[H - 5][x] = 1;

  for (let x = 39; x < 45; x++) { for (let y = H - 5; y < H - 1; y++) tiles[y][x] = 6; }
  for (let x = 38; x < 46; x++) tiles[H - 4][x] = 1;
  for (let x = 46; x < 52; x++) tiles[H - 8][x] = 1;
  for (let x = 52; x < 56; x++) tiles[H - 10][x] = 2;
  for (let x = 55; x < 58; x++) tiles[H - 4][x] = 13;
  for (let x = 58; x < 64; x++) tiles[H - 7][x] = 1;
  for (let y = H - 10; y < H - 4; y++) tiles[y][42] = 4;
  tiles[H - 5][26] = 5;
  for (let y = H - 8; y < H; y++) tiles[y][8] = 4;
  for (let y = H - 10; y < H; y++) tiles[y][36] = 4;
  tiles[H - 8][60] = 14; tiles[H - 9][60] = 14; tiles[H - 10][60] = 14;

  return tiles;
}

// 第3关：火山冰洞 - 温差机关
function generateCaveLevel() {
  const W = 80, H = 35;
  const tiles = Array.from({ length: H }, () => Array(W).fill(0));

  for (let y = H - 4; y < H; y++) for (let x = 0; x < W; x++) tiles[y][x] = 1;

  // 冷区
  for (let x = 4; x < 10; x++) tiles[H - 8][x] = 3;
  for (let y = H - 12; y < H - 4; y++) tiles[y][7] = 4;
  for (let y = H - 10; y < H - 4; y++) tiles[y][5] = 4;

  // 左平台
  for (let x = 10; x < 16; x++) tiles[H - 7][x] = 1;
  for (let x = 12; x < 15; x++) tiles[H - 10][x] = 2;

  // 机关门1
  for (let y = H - 10; y < H - 4; y++) tiles[y][18] = 16;
  tiles[H - 5][17] = 4; tiles[H - 5][19] = 4;

  // 岩浆区
  for (let x = 21; x < 27; x++) { tiles[H - 4][x] = 9; tiles[H - 5][x] = 9; }
  tiles[H - 4][24] = 5;

  // 中部
  for (let x = 28; x < 34; x++) tiles[H - 7][x] = 1;
  for (let x = 31; x < 34; x++) tiles[H - 10][x] = 2;
  for (let y = H - 10; y < H - 4; y++) tiles[y][36] = 4;
  for (let x = 37; x < 40; x++) tiles[H - 4][x] = 13;

  // 机关门2
  for (let y = H - 12; y < H - 4; y++) tiles[y][42] = 16;
  tiles[H - 5][41] = 4; tiles[H - 5][43] = 4;

  // 高区
  for (let y = H - 16; y < H - 12; y++) tiles[y][44] = 4;
  for (let x = 44; x < 49; x++) tiles[H - 16][x] = 2;
  for (let x = 45; x < 48; x++) tiles[H - 13][x] = 1;
  for (let x = 50; x < 56; x++) tiles[H - 15][x] = 1;
  tiles[H - 15][54] = 0; tiles[H - 14][54] = 0;

  // 下降
  for (let x = 56; x < 62; x++) tiles[H - 9][x] = 1;
  for (let x = 57; x < 60; x++) tiles[H - 5][x] = 2;

  // 机关门3
  for (let y = H - 12; y < H - 4; y++) tiles[y][64] = 16;

  // 终点
  for (let x = 66; x < 74; x++) tiles[H - 7][x] = 1;
  for (let x = 65; x < 67; x++) tiles[H - 12][x] = 1;
  tiles[H - 8][72] = 14; tiles[H - 9][72] = 14; tiles[H - 10][72] = 14;

  tiles[H - 5][20] = 5; tiles[H - 5][50] = 5;
  for (let x = 47; x < 50; x++) tiles[H - 4][x] = 9;

  return tiles;
}

// 第4关：深海遗迹
function generateDeepSeaLevel() {
  const W = 90, H = 30;
  const tiles = Array.from({ length: H }, () => Array(W).fill(0));

  for (let y = H - 4; y < H; y++) for (let x = 0; x < W; x++) tiles[y][x] = 11;
  for (let x = 0; x < 6; x++) tiles[H - 5][x] = 11;

  // 水域1
  for (let x = 6; x < 14; x++) { for (let y = H - 5; y < H - 1; y++) tiles[y][x] = 6; }
  // 深水
  for (let x = 14; x < 20; x++) { for (let y = H - 5; y < H; y++) tiles[y][x] = 17; }

  // 平台群
  for (let x = 20; x < 25; x++) tiles[H - 8][x] = 11;
  for (let x = 22; x < 24; x++) tiles[H - 12][x] = 2;

  // 大水域
  for (let x = 25; x < 35; x++) { for (let y = H - 5; y < H - 1; y++) tiles[y][x] = 6; }

  // 柱
  for (let y = H - 10; y < H; y++) tiles[y][28] = 4;
  for (let y = H - 12; y < H - 4; y++) tiles[y][32] = 4;

  // 窄平台
  for (let x = 35; x < 39; x++) tiles[H - 8][x] = 11;
  for (let x = 40; x < 44; x++) tiles[H - 6][x] = 2;

  // 深水迷宫
  for (let x = 45; x < 55; x++) { for (let y = H - 5; y < H; y++) tiles[y][x] = 17; }

  // 浮冰通道（需要通过冰冻）
  for (let x = 55; x < 60; x++) { for (let y = H - 5; y < H - 1; y++) tiles[y][x] = 6; }

  // 高台
  for (let x = 60; x < 66; x++) tiles[H - 12][x] = 11;
  for (let x = 61; x < 64; x++) tiles[H - 16][x] = 2;

  // 下降+尖刺
  for (let x = 66; x < 72; x++) tiles[H - 8][x] = 11;
  for (let x = 67; x < 70; x++) tiles[H - 5][x] = 13;

  // 最后水域
  for (let x = 72; x < 78; x++) { for (let y = H - 5; y < H - 1; y++) tiles[y][x] = 6; }

  // 终点平台
  for (let x = 78; x < 85; x++) tiles[H - 9][x] = 11;
  for (let x = 79; x < 82; x++) tiles[H - 13][x] = 2;

  tiles[H - 10][83] = 14; tiles[H - 11][83] = 14; tiles[H - 12][83] = 14;

  // 热源
  tiles[H - 5][36] = 5; tiles[H - 5][58] = 5;

  return tiles;
}

// 第5关：极光之巅（Boss关）
function generateSummitLevel() {
  const W = 40, H = 15;
  const tiles = Array.from({ length: H }, () => Array(W).fill(0));

  // 底部全雪地
  for (let y = H - 4; y < H; y++) for (let x = 0; x < W; x++) tiles[y][x] = 1;

  // 起始平台
  for (let x = 0; x < 5; x++) tiles[H - 5][x] = 1;

  // 冰平台
  for (let x = 6; x < 10; x++) tiles[H - 7][x] = 2;
  for (let x = 10; x < 14; x++) tiles[H - 6][x] = 1;

  // 中央大平台（boss arena）
  for (let x = 14; x < 28; x++) tiles[H - 6][x] = 1;
  for (let x = 16; x < 26; x++) tiles[H - 8][x] = 2;

  // 右侧
  for (let x = 28; x < 33; x++) tiles[H - 8][x] = 1;
  for (let x = 33; x < 36; x++) tiles[H - 6][x] = 2;

  // 终点（开始不可见）
  tiles[H - 9][34] = 14;
  tiles[H - 10][34] = 14;

  // 热源（很少，Boss关难度）
  tiles[H - 5][16] = 5;
  tiles[H - 5][25] = 5;

  // 深冰装饰
  for (let y = H - 6; y < H; y++) { tiles[y][13] = 4; tiles[y][28] = 4; }

  return tiles;
}

// ========== 关卡实体配置 ==========
const LEVEL_DATA = {
  level1: {
    name: '初始海岸 - 冰晶大陆入口',
    width: 60, height: 25,
    spawn: { x: 64, y: 200 },
    goalX: 48, goalY: 17,
    tiles: generateCoastLevel(),
    entities: [
      { type: 'fish', x: 10, y: 8 },
      { type: 'fish', x: 17, y: 9 },
      { type: 'fish', x: 26, y: 8 },
      { type: 'fish', x: 33, y: 6 },
      { type: 'fish', x: 44, y: 8 },
      { type: 'crystal', x: 37, y: 14 },
      { type: 'crystal', x: 46, y: 10 },
      { type: 'coin', x: 9, y: 17 },
      { type: 'coin', x: 18, y: 12 },
      { type: 'coin', x: 25, y: 15 },
      { type: 'coin', x: 35, y: 15 },
      { type: 'coin', x: 43, y: 16 },
      { type: 'coin', x: 48, y: 13 },
      { type: 'npc', x: 4, y: 17, name: 'old_penguin',
        dialogue: ['欢迎来到冰晶大陆！我是老企鹅爷爷。',
                   '你需要收集所有💎冰晶才能打开传送门回家！',
                   '按 ◀ ▶ 移动，按 ▲ 跳跃，按 ❄ 可以冰冻攻击！',
                   '看到🪙金币了吗？收集它们可以在商店买皮肤！',
                   '向右探索吧，小心冰螃蟹！'] },
      { type: 'enemy', x: 10, y: 16, name: 'ice_crab' },
      { type: 'enemy', x: 28, y: 16, name: 'ice_crab' },
      { type: 'enemy', x: 40, y: 16, name: 'ice_crab' },
    ]
  },
  level2: {
    name: '冰封森林 - 冰冻谜题',
    width: 70, height: 30,
    spawn: { x: 64, y: 200 },
    goalX: 62, goalY: 19,
    tiles: generateForestLevel(),
    entities: [
      { type: 'fish', x: 15, y: 10 },
      { type: 'fish', x: 25, y: 8 },
      { type: 'fish', x: 34, y: 10 },
      { type: 'fish', x: 48, y: 7 },
      { type: 'fish', x: 54, y: 9 },
      { type: 'crystal', x: 8, y: 17 },
      { type: 'crystal', x: 18, y: 14 },
      { type: 'crystal', x: 35, y: 12 },
      { type: 'crystal', x: 48, y: 12 },
      { type: 'crystal', x: 58, y: 10 },
      { type: 'coin', x: 10, y: 18 },
      { type: 'coin', x: 16, y: 14 },
      { type: 'coin', x: 24, y: 20 },
      { type: 'coin', x: 33, y: 15 },
      { type: 'coin', x: 44, y: 15 },
      { type: 'coin', x: 52, y: 14 },
      { type: 'coin', x: 59, y: 17 },
      { type: 'npc', x: 6, y: 17, name: 'arctic_fox',
        dialogue: ['这里是冰封森林！前面有急流，',
                   '用你的冰冻技能 ❄ 可以冻住水面过河！',
                   '这关有很多金币收集哦~',
                   '小心冰面上很滑...'] },
      { type: 'npc', x: 32, y: 20, name: 'seal_merchant',
        dialogue: ['你好旅行者！我是海豹商人。',
                   '收集鱼可以恢复体温哦！',
                   '看到深蓝色的深水区了吗？那里减速更厉害！',
                   '前面有尖刺，小心脚下！'] },
      { type: 'enemy', x: 12, y: 20, name: 'ice_crab' },
      { type: 'enemy', x: 22, y: 10, name: 'ice_crab' },
      { type: 'enemy', x: 30, y: 20, name: 'ice_crab' },
      { type: 'enemy', x: 46, y: 10, name: 'ice_crab' },
      { type: 'enemy', x: 55, y: 20, name: 'ice_crab' },
    ]
  },
  level3: {
    name: '火山冰洞 - 温差机关',
    width: 80, height: 35,
    spawn: { x: 64, y: 200 },
    goalX: 73, goalY: 19,
    tiles: generateCaveLevel(),
    entities: [
      { type: 'fish', x: 12, y: 8 },
      { type: 'fish', x: 22, y: 18 },
      { type: 'fish', x: 33, y: 6 },
      { type: 'fish', x: 46, y: 18 },
      { type: 'fish', x: 58, y: 8 },
      { type: 'fish', x: 68, y: 6 },
      { type: 'crystal', x: 6, y: 22 },
      { type: 'crystal', x: 14, y: 11 },
      { type: 'crystal', x: 32, y: 12 },
      { type: 'crystal', x: 47, y: 14 },
      { type: 'crystal', x: 59, y: 10 },
      { type: 'crystal', x: 67, y: 8 },
      { type: 'coin', x: 8, y: 24 },
      { type: 'coin', x: 15, y: 12 },
      { type: 'coin', x: 26, y: 17 },
      { type: 'coin', x: 38, y: 14 },
      { type: 'coin', x: 49, y: 10 },
      { type: 'coin', x: 60, y: 18 },
      { type: 'coin', x: 70, y: 8 },
      { type: 'npc', x: 3, y: 26, name: 'arctic_fox',
        dialogue: ['火山冰洞很危险！注意温差变化！',
                   '那些棕色的机关门？用冰冻弹 ❄ 射击就能打开！',
                   '黑色的岩浆就在脚下，碰到直接穿透体温！',
                   '记住：冷区和热区交替通过才能存活。'] },
      { type: 'npc', x: 40, y: 25, name: 'baby_penguin',
        dialogue: ['救命！我被困在这里了！',
                   '前面有三道机关门，都需要用冰冻弹打开！',
                   '我收集了一些金币，都给你了，快带我出去吧~'] },
      { type: 'enemy', x: 8, y: 16, name: 'ice_crab' },
      { type: 'enemy', x: 20, y: 8, name: 'ice_crab' },
      { type: 'enemy', x: 35, y: 16, name: 'ice_crab' },
      { type: 'enemy', x: 50, y: 8, name: 'ice_crab' },
      { type: 'enemy', x: 62, y: 16, name: 'ice_crab' },
      { type: 'enemy', x: 69, y: 8, name: 'ice_crab' },
    ]
  },
  level4: {
    name: '深海遗迹 - 水下探险',
    width: 90, height: 30,
    spawn: { x: 64, y: 200 },
    goalX: 84, goalY: 21,
    tiles: generateDeepSeaLevel(),
    entities: [
      { type: 'fish', x: 4, y: 8 },
      { type: 'fish', x: 12, y: 10 },
      { type: 'fish', x: 22, y: 14 },
      { type: 'fish', x: 30, y: 8 },
      { type: 'fish', x: 37, y: 6 },
      { type: 'fish', x: 52, y: 14 },
      { type: 'fish', x: 63, y: 20 },
      { type: 'fish', x: 70, y: 8 },
      { type: 'fish', x: 80, y: 12 },
      { type: 'crystal', x: 2, y: 10 },
      { type: 'crystal', x: 10, y: 20 },
      { type: 'crystal', x: 22, y: 18 },
      { type: 'crystal', x: 36, y: 20 },
      { type: 'crystal', x: 48, y: 10 },
      { type: 'crystal', x: 61, y: 18 },
      { type: 'crystal', x: 69, y: 12 },
      { type: 'crystal', x: 81, y: 15 },
      { type: 'coin', x: 5, y: 17 },
      { type: 'coin', x: 11, y: 14 },
      { type: 'coin', x: 23, y: 20 },
      { type: 'coin', x: 31, y: 12 },
      { type: 'coin', x: 44, y: 18 },
      { type: 'coin', x: 57, y: 14 },
      { type: 'coin', x: 74, y: 10 },
      { type: 'coin', x: 82, y: 16 },
      { type: 'npc', x: 3, y: 17, name: 'seal_merchant',
        dialogue: ['这里是深海遗迹！面前全是水域！',
                   '浅蓝色的水用冰冻弹可以冻成冰桥！',
                   '深蓝色的深水区无法连锁冻住，要一个一个冻！',
                   '善用二段跳和冰冻组合，才能到达对面！'] },
      { type: 'npc', x: 58, y: 20, name: 'snowman',
        dialogue: ['哼...你终于来了...',
                   '我守护这片遗迹已经很久了。',
                   '前面就是最后的试炼——极光之巅！',
                   '祝你好运，勇敢的企鹅！'] },
      { type: 'enemy', x: 6, y: 10, name: 'ice_crab' },
      { type: 'enemy', x: 18, y: 12, name: 'ice_crab' },
      { type: 'enemy', x: 30, y: 16, name: 'ice_crab' },
      { type: 'enemy', x: 42, y: 8, name: 'ice_crab' },
      { type: 'enemy', x: 58, y: 14, name: 'ice_crab' },
      { type: 'enemy', x: 70, y: 16, name: 'ice_crab' },
      { type: 'enemy', x: 78, y: 12, name: 'ice_crab' },
    ]
  },
  level5: {
    name: '极光之巅 - Boss决战',
    width: 40, height: 15,
    spawn: { x: 64, y: 200 },
    goalX: 35, goalY: 7,
    tiles: generateSummitLevel(),
    entities: [
      { type: 'fish', x: 8, y: 6 },
      { type: 'fish', x: 12, y: 6 },
      { type: 'fish', x: 20, y: 8 },
      { type: 'fish', x: 28, y: 5 },
      { type: 'fish', x: 34, y: 8 },
      { type: 'crystal', x: 5, y: 10 },
      { type: 'crystal', x: 15, y: 8 },
      { type: 'crystal', x: 24, y: 6 },
      { type: 'crystal', x: 32, y: 8 },
      { type: 'coin', x: 6, y: 15 },
      { type: 'coin', x: 14, y: 13 },
      { type: 'coin', x: 22, y: 12 },
      { type: 'coin', x: 30, y: 12 },
      { type: 'coin', x: 36, y: 11 },
      { type: 'coin', x: 12, y: 8 },
      { type: 'coin', x: 26, y: 8 },
      { type: 'npc', x: 3, y: 7, name: 'old_penguin',
        dialogue: ['孩子！冰巨人守卫着最后的传送门！',
                   '用冰冻弹 ❄ 击中它3次就能击败它！',
                   '冰巨人会发射冰弹，记得跳跃躲避！',
                   '击败它，收集所有冰晶，你就能回家了！'] },
    ]
  }
};

// ========== 动态关卡获取（level6+使用生成器） ==========
const { generateLevel } = require('./LevelGenerator');

function getLevelData(levelId) {
  const key = 'level' + levelId;
  if (LEVEL_DATA[key]) return LEVEL_DATA[key];
  // 第6关及以后：程序化生成（使用当前gameSeed）
  if (levelId >= 6 && levelId <= 100) {
    return generateLevel(levelId);
  }
  return null;
}

// 返回所有关卡键（用于判断边界）
function getTotalLevels() { return 100; }

module.exports = { LEVEL_DATA, getLevelData, getTotalLevels, generateCoastLevel, generateForestLevel, generateCaveLevel, generateDeepSeaLevel, generateSummitLevel };
