/**
 * 程序化关卡生成器 - 从第6关开始自动生成100关
 *
 * 使用种子化随机（基于 levelId + 游戏种子），
 * 同一种子同一关卡结果一致，但每次新游戏种子不同→地图随机
 */

const TILE_PX = 32;

// Mulberry32 PRNG - 确定性随机
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// 用游戏种子 + 关卡ID 生成独立种子（每局游戏随机，局内确定性）
let _gameSeed = 0;

function setGameSeed(seed) {
  _gameSeed = seed;
}

function makeSeeds(levelId) {
  const a = ((levelId * 2654435761) ^ _gameSeed) >>> 0;
  const b = (((levelId + 1) * 1597334677) ^ _gameSeed) >>> 0;
  return { a, b };
}

// ============ 难度曲线 ============
function getDifficultyParams(levelId) {
  const t = (levelId - 1) / 99; // 0~1

  const width = Math.floor(60 + t * 60);           // 60~120
  const height = Math.floor(25 + t * 13);           // 25~38
  const numCrystals = Math.floor(2 + t * 5);        // 2~7
  const numFish = Math.floor(4 + t * 6);            // 4~10
  const numCoins = Math.floor(5 + t * 6);           // 5~11
  const numEnemies = Math.floor(2 + t * 8);          // 2~10
  const iceRatio = 0.08 + t * 0.22;                  // 8%~30%
  const numSpikes = Math.floor(1 + t * 7);           // 1~8
  const waterChance = Math.max(0, (t - 0.03) / 0.97); // 0 at start, 1 at end
  const doorChance = Math.max(0, (t - 0.08) / 0.92);  // 0 after ~8, 1 at end
  const deepWaterChance = Math.max(0, (t - 0.18) / 0.82); // 0 after ~18
  const lavaChance = Math.max(0, (t - 0.28) / 0.72) * 0.3; // rare after ~28
  const numHeat = Math.max(0, Math.floor(3 - t * 3));    // 3~0

  return {
    width, height, numCrystals, numFish, numCoins, numEnemies,
    iceRatio, numSpikes, waterChance, doorChance,
    deepWaterChance, lavaChance, numHeat
  };
}

// ============ 主题 ============
function getTheme(levelId) {
  const idx = Math.floor((levelId - 1) / 10);
  const within = ((levelId - 1) % 10) + 1;
  const themes = [
    '初始海岸', '冰封森林', '火山冰洞', '深海遗迹', '极光之巅',
    '暴风雪原', '冰晶矿洞', '远古遗迹', '深渊之门', '终极试炼'
  ];
  return {
    name: themes[idx] || '终极试炼',
    index: idx,
    within: within,
  };
}

// ============ 地形生成 ============
function generateTerrain(levelId, params) {
  const { W, H } = { W: params.width, H: params.height };
  const tiles = Array.from({ length: H }, () => Array(W).fill(0));
  const rng = mulberry32(makeSeeds(levelId).a);

  // 底部 3-4 行实心地面
  const groundDepth = 3 + Math.floor(rng() * 2); // 3~4
  const groundTile = 1; // 雪地
  for (let y = H - groundDepth; y < H; y++) {
    for (let x = 0; x < W; x++) {
      tiles[y][x] = groundTile;
    }
  }

  // 出生点附近平台（确保教程性质：放一个鱼在低处）
  for (let x = 0; x < 8; x++) {
    for (let y = H - groundDepth; y < H; y++) {
      tiles[y][x] = 6; // 水
    }
  }
  tiles[H - groundDepth][0] = 6;
  tiles[H - groundDepth][1] = 6;
  tiles[H - groundDepth][2] = 6;
  // 起始站台
  for (let x = 3; x < 8; x++) tiles[H - groundDepth - 1][x] = 1;

  // === 平台放置算法 ===
  // 从 x=8 到 x=W-8，随机放置平台
  let currentX = 8;
  let currentY = H - groundDepth - 1; // 初始在底部上方

  // 关键路径点记录（用于可达性验证）
  const pathPoints = [{ x: currentX, y: currentY }];

  while (currentX < W - 10) {
    // 决定下一个平台参数
    const gap = 2 + Math.floor(rng() * 4); // 2~5格间隔
    const platLen = 3 + Math.floor(rng() * 5); // 3~7格平台宽度
    const yOffset = Math.floor((rng() - 0.5) * 4); // -2~2高度变化

    let nextX = currentX + gap;
    let nextY = Math.max(2, Math.min(H - groundDepth - 2, currentY + yOffset));

    // 如果太靠近右侧边缘，直接创建通往终点的平台
    if (nextX + platLen + 8 > W) {
      nextX = W - platLen - 4;
      nextY = 3 + Math.floor(rng() * 4); // 终点在高处
    }

    const platTile = rng() < params.iceRatio ? 2 : 1; // 雪/冰

    // 放置平台
    for (let x = nextX; x < nextX + platLen && x < W; x++) {
      tiles[nextY][x] = platTile;
      // 平台下方填充（防止看起来悬浮无支撑）
      if (nextY + 1 < H - groundDepth) {
        tiles[nextY + 1][x] = tiles[nextY + 1][x] || 4; // 支撑柱
      }
    }

    // 记录路径点
    pathPoints.push({ x: nextX + Math.floor(platLen / 2), y: nextY });

    // 偶尔加一个上方小平台（跳跃收集品用）
    if (rng() < 0.3 && nextY > 5) {
      const upperLen = 2 + Math.floor(rng() * 2); // 2~3格
      const upperX = nextX + Math.floor(rng() * (platLen - upperLen));
      const upperY = nextY - 3 - Math.floor(rng() * 2); // 上方3-4格
      if (upperY > 1) {
        for (let x = upperX; x < upperX + upperLen && x < W; x++) {
          tiles[upperY][x] = rng() < 0.5 ? 2 : 1;
        }
      }
    }

    currentX = nextX + platLen;
    currentY = nextY;
  }

  // === 垂直元素（高落差、窄通道）- 高难度关卡 ===
  if (levelId > 50) {
    const rngV = mulberry32(levelId * 31337);
    const numPillars = Math.floor((levelId - 50) / 10); // 1~5根
    for (let pi = 0; pi < numPillars; pi++) {
      const px = 10 + Math.floor(rngV() * (W - 20));
      const py = H - groundDepth - 5 - Math.floor(rngV() * 5);
      const ph = 5 + Math.floor(rngV() * 6);
      // 确保不阻塞已有平台
      let canPlace = true;
      for (let dy = 0; dy < ph; dy++) {
        const ty = py - dy;
        if (ty >= 0 && tiles[ty][px] !== 0) { canPlace = false; break; }
        if (ty >= 0 && tiles[ty][px + 1] !== 0 && tiles[ty][px + 1] !== undefined) { canPlace = false; break; }
      }
      if (canPlace) {
        // 竖直墙 + 1-2格宽通行缝隙
        for (let dy = 0; dy < ph; dy++) {
          const ty = py - dy;
          if (ty > 0) {
            tiles[ty][px] = 4;
            tiles[ty][px + 1] = 4;
          }
        }
        // 在缝隙对面放小平台
        if (py - ph > 2) {
          tiles[py - ph][px - 2] = 2;
          tiles[py - ph][px - 3] = 2;
        }
      }
    }
  }

  // 确保终点位置附近有平台
  const goalX = W - 4;
  const goalY = 2 + Math.floor(rng() * 4);
  if (goalY < H - groundDepth) {
    for (let x = W - 7; x < W; x++) {
      tiles[goalY + 1][x] = 1; // 终点下方平台
    }
  }
  // 终点标记
  tiles[goalY][W - 3] = 14;
  if (goalY > 0) tiles[goalY - 1][W - 3] = 14;
  if (goalY > 1) tiles[goalY - 2][W - 3] = 14;

  // === 水域生成 ===
  if (params.waterChance > 0) {
    const rng2 = mulberry32(makeSeeds(levelId).b + 1000);
    let waterPlaced = 0;
    const maxWater = Math.floor(params.waterChance * 4) + (rng2() < 0.3 ? 1 : 0);

    for (let attempt = 0; attempt < 20 && waterPlaced < maxWater; attempt++) {
      const wx = 10 + Math.floor(rng2() * (W - 20));
      const poolW = 3 + Math.floor(rng2() * 6); // 3~8格宽
      const isDeep = params.deepWaterChance > 0 && rng2() < params.deepWaterChance * 0.5;
      const waterTile = isDeep ? 17 : 6;

      let canPlace = true;
      for (let dx = 0; dx < poolW; dx++) {
        const tx = wx + dx;
        if (tx >= W - 5) { canPlace = false; break; }
        // 不能在已有平台上挖水
        if (tiles[H - groundDepth][tx] !== groundTile) { canPlace = false; break; }
      }

      if (canPlace && poolW > 0) {
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < poolW; dx++) {
            tiles[H - groundDepth + dy][wx + dx] = waterTile;
          }
        }
        waterPlaced++;
      }
    }
  }

  // === 岩浆生成（替代少量水） ===
  if (params.lavaChance > 0) {
    const rng3 = mulberry32(makeSeeds(levelId).b + 2000);
    if (rng3() < params.lavaChance) {
      const lx = 10 + Math.floor(rng3() * (W - 20));
      const lw = 2 + Math.floor(rng3() * 3);
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < lw; dx++) {
          if (lx + dx < W - 5 && tiles[H - groundDepth + dy][lx + dx] === groundTile) {
            tiles[H - groundDepth + dy][lx + dx] = 9;
          }
        }
      }
    }
  }

  // === 尖刺 ===
  const rng4 = mulberry32(makeSeeds(levelId).b + 3000);
  let spikesPlaced = 0;
  for (let attempt = 0; attempt < params.numSpikes * 4 && spikesPlaced < params.numSpikes; attempt++) {
    const sx = 5 + Math.floor(rng4() * (W - 10));
    // 尖刺放在地面上
    if (tiles[H - groundDepth][sx] === groundTile) {
      tiles[H - groundDepth][sx] = 13;
      spikesPlaced++;
    }
  }

  // === 机关门 ===
  if (params.doorChance > 0) {
    const rng5 = mulberry32(makeSeeds(levelId).b + 4000);
    let doorsPlaced = 0;
    const maxDoors = Math.floor(params.doorChance * 3);

    for (let attempt = 0; attempt < 20 && doorsPlaced < maxDoors; attempt++) {
      const dx = 10 + Math.floor(rng5() * (W - 20));
      // 找地面向上3~6格放门
      for (let dy = 1; dy <= 6; dy++) {
        const ty = H - groundDepth - dy;
        if (ty > 2 && tiles[ty][dx] === 0 && tiles[ty + 1][dx] === groundTile) {
          // 放置门（2格高）
          for (let dh = 0; dh < 3; dh++) {
            if (ty - dh > 0) tiles[ty - dh][dx] = 16;
          }
          doorsPlaced++;
          break;
        }
      }
    }
  }

  // === 热源 ===
  const rng6 = mulberry32(makeSeeds(levelId).b + 5000);
  let heatPlaced = 0;
  for (let attempt = 0; attempt < params.numHeat * 4 && heatPlaced < params.numHeat; attempt++) {
    const hx = 5 + Math.floor(rng6() * (W - 10));
    if (tiles[H - groundDepth][hx] === groundTile || tiles[H - groundDepth][hx] === 1) {
      tiles[H - groundDepth - 1][hx] = 5;
      heatPlaced++;
    }
  }

  return { tiles, goalX, goalY, pathPoints };
}

// ============ Boss关地形（小舞台） ============
function generateBossTerrain(levelId) {
  const W = 40, H = 15;
  const tiles = Array.from({ length: H }, () => Array(W).fill(0));
  const rng = mulberry32(levelId * 17);

  // 底部实心
  for (let y = H - 4; y < H; y++) {
    for (let x = 0; x < W; x++) {
      tiles[y][x] = 1;
    }
  }

  // 起始平台
  for (let x = 0; x < 6; x++) tiles[H - 5][x] = 1;

  // 中间大平台（boss战斗区）
  for (let x = 10; x < 32; x++) tiles[H - 6][x] = 1;
  for (let x = 12; x < 30; x++) tiles[H - 8][x] = 2; // 冰面

  // 两侧小平台
  for (let x = 6; x < 9; x++) tiles[H - 7][x] = 2;
  for (let x = 33; x < 37; x++) tiles[H - 8][x] = 1;

  // 终点标记
  tiles[H - 9][35] = 14;
  tiles[H - 10][35] = 14;

  // 少量热源
  tiles[H - 5][14] = 5;
  tiles[H - 5][28] = 5;

  // 少量尖刺增加难度
  if (rng() < 0.5) tiles[H - 4][20] = 13;

  return { tiles, goalX: 35, goalY: 9 };
}

// ============ NPC对话模板 ============
const NPC_DIALOGUES = {
  coast: [
    ['欢迎来到初始海岸！', '这里很安全，适合热身探险。', '记得收集🐟鱼和💎冰晶！', '按 ▼ + 方向键可以滑铲通过狭窄通道！'],
    ['海岸的风很舒服吧？', '练习二段跳可以到达更高的地方！', '试试按两下▲跳跃键！'],
  ],
  forest: [
    ['冰封森林的树木已被冰封千年...', '水面用冰冻弹❄可以冻成冰桥！', '小心冰面很滑，控制好速度！'],
    ['森林深处有更多危险。', '别忘了收集所有冰晶才能开门！'],
  ],
  cave: [
    ['火山冰洞温差极大！', '看到棕色的机关门了吗？用❄射击它！', '岩浆穿透体温，一定要避开！'],
    ['冷热交替通过才能存活！', '先找热源恢复体温再去冷区。'],
  ],
  ruins: [
    ['深海遗迹...这里的深水无法连锁冻住！', '要一个一个冻，慢慢前进。', '二段跳配合冰冻弹是最佳策略！'],
    ['小心深蓝色的深水区，减速极强！', '找到所有冰晶，出口就在前方！'],
  ],
  aurora: [
    ['极光之巅！你已经很厉害了！', '接下来的挑战会更加艰难...', '善用所有技能，不要放弃！'],
    ['冰巨人守护着传送门！', '用冰冻弹❄攻击它！'],
  ],
  blizzard: [
    ['暴风雪原...能见度很低！', '密集的尖刺需要仔细判断跳跃时机！', '保持冷静，不要着急。'],
    ['这关的敌人会更加凶猛！', '冰冻弹是你的救命稻草！'],
  ],
  crystal: [
    ['冰晶矿洞有很多高落差地形！', '利用二段跳攀爬垂直区域！', '窄通道要善用滑铲技能！'],
    ['这些矿洞富含冰晶，多收集！'],
  ],
  ancient: [
    ['远古遗迹充满机关门迷宫！', '每道门都需要冰冻弹打开！', '找对路线才能通关！'],
    ['迷宫不可怕，耐心最重要！'],
  ],
  abyss: [
    ['深渊之门...最后的挑战！', '密集敌人+陷阱，极限操作！', '你已经走到这一步，不能放弃！'],
    ['深渊在注视着你...勇敢前进！'],
  ],
  trial: [
    ['终极试炼！所有元素汇聚于此！', '这是最后的考验了！', '展现你全部的实力吧！'],
    ['战胜这一切，你就能回家了！'],
  ],
};

function getNPCDialogue(levelId) {
  const idx = Math.floor((levelId - 1) / 10);
  const keys = ['coast', 'forest', 'cave', 'ruins', 'aurora', 'blizzard', 'crystal', 'ancient', 'abyss', 'trial'];
  const key = keys[idx] || 'trial';
  // 根据在主题内的位置选择对话
  const dialogues = NPC_DIALOGUES[key];
  const di = (levelId % 2 === 0) ? 1 : 0;
  return dialogues[Math.min(di, dialogues.length - 1)];
}

// ============ 实体放置 ============
function placeEntities(levelId, params, tiles, W, H, goalX, goalY) {
  const rng = mulberry32(makeSeeds(levelId).b);
  const entities = [];

  // 收集地面平台位置列表（用于放置敌人等）
  const platforms = [];
  for (let x = 1; x < W - 1; x++) {
    for (let y = 1; y < H - 1; y++) {
      const tile = tiles[y][x];
      const above = tiles[y - 1] ? tiles[y - 1][x] : 0;
      const below = tiles[y + 1] ? tiles[y + 1][x] : 0;
      // 实心地面 + 上方空的 = 可站立表面
      if ([1, 2, 7, 11].includes(tile) && above === 0) {
        platforms.push({ x, y: y - 1, surface: tile }); // y-1 = 站立位置
      }
    }
  }

  // 按x分组，每4格宽的区域选一个代表
  const regionMap = {};
  for (const p of platforms) {
    const region = Math.floor(p.x / 4);
    const key = `${region}_${p.y}`;
    if (!regionMap[key] || Math.abs(p.x - (region * 4 + 2)) < Math.abs(regionMap[key].x - (region * 4 + 2))) {
      regionMap[key] = p;
    }
  }
  const uniquePlatforms = Object.values(regionMap);
  uniquePlatforms.sort((a, b) => a.x - b.x);

  // === NPC放置（起点附近） ===
  const npcPlatforms = uniquePlatforms.filter(p => p.x < 12 && p.y > 0);
  if (npcPlatforms.length > 0) {
    const npcSpot = npcPlatforms[0];
    const npcNames = ['old_penguin', 'arctic_fox', 'seal_merchant', 'baby_penguin', 'snowman'];
    const npcName = npcNames[Math.floor(levelId / 2) % npcNames.length];
    entities.push({
      type: 'npc',
      x: npcSpot.x,
      y: npcSpot.y,
      name: npcName,
      dialogue: getNPCDialogue(levelId),
    });
  }

  // === 鱼放置（跳跃路径上） ===
  // 优先放在跳跃路径经过的格子
  let fishPlaced = 0;
  const triedPositions = new Set();

  // 先放一个在起点附近低处（教程性质）
  entities.push({ type: 'fish', x: 5, y: H - 7 });
  fishPlaced++;

  for (let attempt = 0; attempt < params.numFish * 5 && fishPlaced < params.numFish; attempt++) {
    const idx = Math.floor(rng() * uniquePlatforms.length);
    const p = uniquePlatforms[idx];
    if (!p) continue;
    const posKey = `${p.x}_${p.y - 1}`;
    if (triedPositions.has(posKey)) continue;
    triedPositions.add(posKey);

    // 鱼放在平台上方
    const fy = p.y - 1;
    if (fy > 1 && fy < H - 2) {
      entities.push({ type: 'fish', x: p.x, y: fy });
      fishPlaced++;
    }
  }

  // === 冰晶放置（较难到达的位置） ===
  let crystalsPlaced = 0;
  triedPositions.clear();
  // 按x分散放置冰晶
  const crystalInterval = Math.floor(W / (params.numCrystals + 1));
  for (let ci = 0; ci < params.numCrystals; ci++) {
    const targetX = crystalInterval * (ci + 1) + Math.floor((rng() - 0.5) * 4);
    // 找到targetX附近的平台上方位置
    let best = null;
    let bestDist = Infinity;
    for (const p of uniquePlatforms) {
      const dist = Math.abs(p.x - targetX) + Math.abs(p.y - 5);
      if (dist < bestDist && !triedPositions.has(`${p.x}_${p.y - 2}`)) {
        best = p;
        bestDist = dist;
      }
    }
    if (best) {
      const cx = best.x;
      const cy = best.y - 2; // 放在平台上方2格
      if (cy > 1) {
        triedPositions.add(`${cx}_${cy}`);
        entities.push({ type: 'crystal', x: cx, y: cy });
        crystalsPlaced++;
      }
    }
  }

  // 如果不够，在远一些的平台补放
  for (let attempt = 0; attempt < params.numCrystals * 3 && crystalsPlaced < params.numCrystals; attempt++) {
    const idx = Math.floor(rng() * uniquePlatforms.length);
    const p = uniquePlatforms[idx];
    if (!p || triedPositions.has(`${p.x}_${p.y - 2}`)) continue;
    if (p.y > 3) {
      triedPositions.add(`${p.x}_${p.y - 2}`);
      entities.push({ type: 'crystal', x: p.x, y: p.y - 2 });
      crystalsPlaced++;
    }
  }

  // === 金币放置 ===
  let coinsPlaced = 0;
  const coinSet = new Set();
  // 优先在平台表面放置（Fisher-Yates shuffle，确定性）
  const shuffled = [...uniquePlatforms];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  for (const p of shuffled) {
    if (coinsPlaced >= params.numCoins) break;
    const key = `${p.x}_${p.y}`;
    if (coinSet.has(key)) continue;
    coinSet.add(key);
    entities.push({ type: 'coin', x: p.x, y: p.y });
    coinsPlaced++;
  }

  // 如果还不够，在空域随机放置
  for (let attempt = 0; attempt < params.numCoins * 5 && coinsPlaced < params.numCoins; attempt++) {
    const cx = 3 + Math.floor(rng() * (W - 6));
    const cy = 2 + Math.floor(rng() * (H - 5));
    const key = `${cx}_${cy}`;
    if (coinSet.has(key)) continue;
    // 金币不能放在实心块上
    if (tiles[cy] && tiles[cy][cx] === 0 && tiles[cy + 1] && [1, 2, 7, 11].includes(tiles[cy + 1][cx])) {
      coinSet.add(key);
      entities.push({ type: 'coin', x: cx, y: cy });
      coinsPlaced++;
    }
  }

  // === 敌人放置 ===
  let enemiesPlaced = 0;
  const enemyPositions = [];
  for (let attempt = 0; attempt < params.numEnemies * 5 && enemiesPlaced < params.numEnemies; attempt++) {
    const idx = Math.floor(rng() * uniquePlatforms.length);
    const p = uniquePlatforms[idx];
    if (!p) continue;
    // 间隔至少8格
    const tooClose = enemyPositions.some(ep => Math.abs(ep.x - p.x) < 8);
    if (tooClose) continue;
    // 不在起点附近（前8格）
    if (p.x < 8) continue;

    enemyPositions.push(p);
    entities.push({ type: 'enemy', x: p.x, y: p.y, name: 'ice_crab' });
    enemiesPlaced++;
  }

  return entities;
}

// ============ Boss实体 ============
function placeBossEntities(levelId, W, H) {
  const rng = mulberry32(levelId * 131);
  const entities = [];

  // Boss关的收集品
  entities.push({ type: 'fish', x: 6, y: H - 8 });
  entities.push({ type: 'fish', x: 14, y: H - 8 });
  entities.push({ type: 'fish', x: 24, y: H - 8 });
  entities.push({ type: 'fish', x: 30, y: H - 9 });

  // 冰晶3-5颗
  const numCrystals = 3 + Math.floor((levelId / 10) / 3);
  const crystalXs = [3, 12, 20, 28, 35];
  for (let i = 0; i < Math.min(numCrystals, crystalXs.length); i++) {
    entities.push({ type: 'crystal', x: crystalXs[i], y: H - 9 });
  }

  // 金币
  entities.push({ type: 'coin', x: 8, y: H - 8 });
  entities.push({ type: 'coin', x: 18, y: H - 9 });
  entities.push({ type: 'coin', x: 26, y: H - 10 });
  entities.push({ type: 'coin', x: 34, y: H - 7 });

  // NPC
  entities.push({
    type: 'npc', x: 3, y: H - 6,
    name: 'old_penguin',
    dialogue: [
      '小心！冰巨人来了！',
      `用冰冻弹❄攻击它 ${Math.floor(3 + levelId / 30)} 次就能击败！`,
      '收集场上的冰晶，传送门才会激活！',
      '躲避冰弹，找机会反击！',
    ],
  });

  return entities;
}

// ============ 主入口 ============
function generateLevel(levelId) {
  const isBoss = (levelId % 10 === 0);

  if (isBoss) {
    const { tiles, goalX, goalY } = generateBossTerrain(levelId);
    const W = 40, H = 15;
    const entities = placeBossEntities(levelId, W, H);
    const theme = getTheme(levelId);

    return {
      name: `${theme.name} ${theme.index + 1}-${theme.within}`,
      width: W,
      height: H,
      spawn: { x: 64, y: 200 },
      goalX,
      goalY,
      tiles,
      entities,
      isBoss: true,
    };
  }

  const params = getDifficultyParams(levelId);
  const theme = getTheme(levelId);
  const { tiles, goalX, goalY } = generateTerrain(levelId, params);
  const W = params.width, H = params.height;
  const entities = placeEntities(levelId, params, tiles, W, H, goalX, goalY);

  return {
    name: `${theme.name} ${theme.index + 1}-${theme.within}`,
    width: W,
    height: H,
    spawn: { x: 64, y: 200 },
    goalX,
    goalY,
    tiles,
    entities,
    isBoss: false,
  };
}

module.exports = { generateLevel, getDifficultyParams, getTheme, setGameSeed };
