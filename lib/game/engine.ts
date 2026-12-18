import {
  FURNITURE_CATALOG,
  HOUSE_STEPS,
  SEASON_ORDER,
  TROUBLE_TEMPLATES,
  getHouseStep,
  getTierSpec,
  getWeatherSpec,
} from './catalog';
import {
  FurnitureCategory,
  GameState,
  HouseStats,
  PlacedFurniture,
  Season,
  TroubleEvent,
  TroubleKind,
  WeatherKind,
} from './types';

export function getOrientedFootprint(
  category: FurnitureCategory,
  tier: number,
  rotation: 0 | 1 | 2 | 3,
): { w: number; d: number } {
  const spec = getTierSpec(category, tier);
  if (rotation % 2 === 1) {
    return { w: spec.sizeD, d: spec.sizeW };
  }
  return { w: spec.sizeW, d: spec.sizeD };
}

export function getOccupiedCells(item: {
  category: FurnitureCategory;
  tier: number;
  gx: number;
  gz: number;
  rotation: 0 | 1 | 2 | 3;
}): Array<{ x: number; z: number }> {
  const { w, d } = getOrientedFootprint(item.category, item.tier, item.rotation);
  const cells: Array<{ x: number; z: number }> = [];
  for (let dx = 0; dx < w; dx++) {
    for (let dz = 0; dz < d; dz++) {
      cells.push({ x: item.gx + dx, z: item.gz + dz });
    }
  }
  return cells;
}

export function canPlaceFurniture(
  houseStep: number,
  placed: PlacedFurniture[],
  candidate: {
    id?: string;
    category: FurnitureCategory;
    tier: number;
    gx: number;
    gz: number;
    rotation: 0 | 1 | 2 | 3;
  },
): boolean {
  const house = getHouseStep(houseStep);
  const cells = getOccupiedCells(candidate);

  for (const c of cells) {
    if (c.x < 0 || c.z < 0 || c.x >= house.gridW || c.z >= house.gridD) {
      return false;
    }
  }

  for (const other of placed) {
    if (candidate.id && other.id === candidate.id) continue;
    const otherCells = getOccupiedCells(other);
    for (const c of cells) {
      for (const oc of otherCells) {
        if (c.x === oc.x && c.z === oc.z) {
          return false;
        }
      }
    }
  }

  return true;
}

export function findFreeGridSpot(
  houseStep: number,
  placed: PlacedFurniture[],
  category: FurnitureCategory,
  tier: number,
  rotation: 0 | 1 | 2 | 3 = 0,
): { gx: number; gz: number; rotation: 0 | 1 | 2 | 3 } | null {
  const house = getHouseStep(houseStep);
  const tryRotations: Array<0 | 1 | 2 | 3> = [rotation, ((rotation + 1) % 4) as 0 | 1 | 2 | 3];
  for (const rot of tryRotations) {
    for (let z = 0; z < house.gridD; z++) {
      for (let x = 0; x < house.gridW; x++) {
        if (
          canPlaceFurniture(houseStep, placed, {
            category,
            tier,
            gx: x,
            gz: z,
            rotation: rot,
          })
        ) {
          return { gx: x, gz: z, rotation: rot };
        }
      }
    }
  }
  return null;
}

export function computeRepairCost(state: GameState): number {
  const missing = Math.max(0, 100 - Math.round(state.houseDurability));
  if (missing <= 0) return 0;
  const nominal = Math.round(missing * (110 + state.houseStep * 50));
  return Math.min(Math.max(0, state.money), nominal);
}

export function computeHouseStats(state: GameState): HouseStats {
  let interiorScore = 0;
  let passiveTickIncome = 0;

  for (const item of state.furniture) {
    const spec = getTierSpec(item.category, item.tier);
    interiorScore += spec.comfortScore;
    passiveTickIncome += Math.round(spec.passiveBonus * 0.35);
  }

  const durabilityPenaltyActive = state.houseDurability < 65;
  const baseMultiplier = 1 + interiorScore * 0.0085;
  const rewardMultiplier = Number(
    (durabilityPenaltyActive ? baseMultiplier * 0.85 : baseMultiplier).toFixed(2),
  );
  const nextStep =
    state.houseStep < HOUSE_STEPS.length
      ? getHouseStep(state.houseStep + 1)
      : null;

  const canMove =
    nextStep !== null &&
    interiorScore >= nextStep.requiredScore &&
    state.money >= nextStep.moveCost;

  const scoreProgress = nextStep
    ? Math.min(1, interiorScore / Math.max(1, nextStep.requiredScore))
    : 1;
  const moneyProgress = nextStep
    ? Math.min(1, state.money / Math.max(1, nextStep.moveCost))
    : 1;

  const repairCost = computeRepairCost(state);
  const needsRepair = state.houseDurability < 100;

  return {
    interiorScore,
    rewardMultiplier,
    passiveTickIncome: Math.max(1000, passiveTickIncome),
    nextStep,
    canMove,
    scoreProgress,
    moneyProgress,
    repairCost,
    needsRepair,
    durabilityPenaltyActive,
  };
}

export function createInitialGameState(): GameState {
  const starterFurniture: PlacedFurniture[] = [
    {
      id: 'f-1',
      category: 'tv',
      tier: 1,
      gx: 2,
      gz: 0,
      rotation: 0,
    },
    {
      id: 'f-2',
      category: 'sofa',
      tier: 1,
      gx: 2,
      gz: 3,
      rotation: 2,
    },
    {
      id: 'f-3',
      category: 'chair',
      tier: 1,
      gx: 0,
      gz: 2,
      rotation: 1,
    },
  ];

  return {
    houseStep: 1,
    money: 28000,
    totalEarned: 28000,
    troublesSolved: 0,
    furniture: starterFurniture,
    activeTrouble: null,
    penthouseCleared: false,
    nextIdCounter: 4,
    tutorialStep: 0,
    season: 'spring',
    weather: 'clear',
    houseDurability: 100,
    repairsCompleted: 0,
    disastersSurvived: 0,
  };
}

export const TUTORIAL_STEP_BONUSES: Record<number, number> = {
  0: 5000,
  1: 8000,
  2: 8000,
  3: 15000,
};

export function advanceTutorialStep(
  state: GameState,
  expectedStep: 0 | 1 | 2 | 3,
): { advanced: boolean; bonus: number; state: GameState } {
  if (state.tutorialStep !== expectedStep) {
    return { advanced: false, bonus: 0, state };
  }
  const bonus = TUTORIAL_STEP_BONUSES[expectedStep] ?? 0;
  const nextStep = (expectedStep + 1) as 1 | 2 | 3 | 4;
  return {
    advanced: true,
    bonus,
    state: {
      ...state,
      tutorialStep: nextStep,
      money: state.money + bonus,
      totalEarned: state.totalEarned + bonus,
    },
  };
}

export function skipTutorial(state: GameState): GameState {
  if (state.tutorialStep === 4) return state;
  return { ...state, tutorialStep: 4 };
}

export function buyNewFurniture(
  state: GameState,
  category: FurnitureCategory,
): { ok: boolean; state: GameState; placedId?: string; reason?: string } {
  const spec = getTierSpec(category, 1);
  if (state.money < spec.price) {
    return { ok: false, state, reason: '자금이 부족합니다.' };
  }

  const spot = findFreeGridSpot(state.houseStep, state.furniture, category, 1, 0);
  if (!spot) {
    return {
      ok: false,
      state,
      reason: '집에 빈 공간이 부족합니다. 더 넓은 집으로 이사하거나 가구를 정리하세요!',
    };
  }

  const newId = `f-${state.nextIdCounter}`;
  const newItem: PlacedFurniture = {
    id: newId,
    category,
    tier: 1,
    gx: spot.gx,
    gz: spot.gz,
    rotation: spot.rotation,
  };

  return {
    ok: true,
    placedId: newId,
    state: {
      ...state,
      money: state.money - spec.price,
      furniture: [...state.furniture, newItem],
      nextIdCounter: state.nextIdCounter + 1,
    },
  };
}

export function upgradePlacedFurniture(
  state: GameState,
  furnitureId: string,
): { ok: boolean; state: GameState; reason?: string } {
  const target = state.furniture.find((f) => f.id === furnitureId);
  if (!target) {
    return { ok: false, state, reason: '가구를 찾을 수 없습니다.' };
  }

  const catSpec = FURNITURE_CATALOG[target.category];
  if (target.tier >= catSpec.tiers.length) {
    return { ok: false, state, reason: '이미 최고 등급 가구입니다.' };
  }

  const nextTier = (target.tier + 1) as 1 | 2 | 3 | 4;
  const nextSpec = getTierSpec(target.category, nextTier);
  if (state.money < nextTierPrice(target.category, nextTier)) {
    return { ok: false, state, reason: '자금이 부족합니다.' };
  }

  const updated = state.furniture.map((f) =>
    f.id === furnitureId ? { ...f, tier: nextTier } : f,
  );

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - nextSpec.price,
      furniture: updated,
    },
  };
}

function nextTierPrice(category: FurnitureCategory, tier: number): number {
  return getTierSpec(category, tier).price;
}

export function movePlacedFurniture(
  state: GameState,
  furnitureId: string,
  gx: number,
  gz: number,
  rotation?: 0 | 1 | 2 | 3,
): { ok: boolean; state: GameState } {
  const target = state.furniture.find((f) => f.id === furnitureId);
  if (!target) return { ok: false, state };

  const rot = rotation !== undefined ? rotation : target.rotation;
  const valid = canPlaceFurniture(state.houseStep, state.furniture, {
    id: furnitureId,
    category: target.category,
    tier: target.tier,
    gx,
    gz,
    rotation: rot,
  });

  if (!valid) return { ok: false, state };

  return {
    ok: true,
    state: {
      ...state,
      furniture: state.furniture.map((f) =>
        f.id === furnitureId ? { ...f, gx, gz, rotation: rot } : f,
      ),
    },
  };
}

export function sellPlacedFurniture(
  state: GameState,
  furnitureId: string,
): { ok: boolean; state: GameState; refund: number; reason?: string } {
  if (state.furniture.length <= 1) {
    return {
      ok: false,
      state,
      refund: 0,
      reason: '최소 1개의 가구는 집에 남아있어야 합니다.',
    };
  }
  const target = state.furniture.find((f) => f.id === furnitureId);
  if (!target) return { ok: false, state, refund: 0 };

  const spec = getTierSpec(target.category, target.tier);
  const refund = Math.round(spec.price * 0.6);

  return {
    ok: true,
    refund,
    state: {
      ...state,
      money: state.money + refund,
      furniture: state.furniture.filter((f) => f.id !== furnitureId),
    },
  };
}

export function createTroubleEvent(
  state: GameState,
  rng: () => number = Math.random,
  now: number = Date.now(),
): TroubleEvent | null {
  if (state.activeTrouble) return state.activeTrouble;

  const house = getHouseStep(state.houseStep);
  const hasTv = state.furniture.some((f) => f.category === 'tv');
  const pool: TroubleKind[] = [
    'packages',
    'dust',
    'plant_dry',
    'recycling',
    'breaker',
  ];
  if (hasTv) pool.push('tv_glitch', 'tv_glitch');

  const kind = pool[Math.floor(rng() * pool.length)];
  const tpl = TROUBLE_TEMPLATES[kind];

  // Try to pick a floor spot near relevant furniture or an open tile
  let gx = Math.floor(rng() * house.gridW);
  let gz = Math.floor(rng() * house.gridD);

  if (kind === 'tv_glitch') {
    const tv = state.furniture.find((f) => f.category === 'tv');
    if (tv) {
      gx = Math.min(house.gridW - 1, Math.max(0, tv.gx));
      gz = Math.min(house.gridD - 1, Math.max(0, tv.gz + 1));
    }
  } else {
    // Prefer an unoccupied tile so the trouble prop doesn't clip inside a sofa
    const freeTiles: Array<{ x: number; z: number }> = [];
    const occupied = new Set<string>();
    for (const item of state.furniture) {
      for (const c of getOccupiedCells(item)) {
        occupied.add(`${c.x},${c.z}`);
      }
    }
    for (let z = 0; z < house.gridD; z++) {
      for (let x = 0; x < house.gridW; x++) {
        if (!occupied.has(`${x},${z}`)) {
          freeTiles.push({ x, z });
        }
      }
    }
    if (freeTiles.length > 0) {
      const pick = freeTiles[Math.floor(rng() * freeTiles.length)];
      gx = pick.x;
      gz = pick.z;
    }
  }

  const stats = computeHouseStats(state);
  const baseReward = Math.round(
    house.troubleBaseReward * tpl.rewardFactor * stats.rewardMultiplier,
  );

  return {
    id: `t-${now}-${Math.floor(rng() * 1000)}`,
    kind,
    title: tpl.title,
    description: tpl.description,
    gx,
    gz,
    baseReward,
    fixDurationSec: tpl.fixDurationSec,
    createdAt: now,
  };
}

export function resolveActiveTrouble(state: GameState): {
  ok: boolean;
  state: GameState;
  earned: number;
} {
  if (!state.activeTrouble) {
    return { ok: false, state, earned: 0 };
  }

  const earned = state.activeTrouble.baseReward;
  return {
    ok: true,
    earned,
    state: {
      ...state,
      money: state.money + earned,
      totalEarned: state.totalEarned + earned,
      troublesSolved: state.troublesSolved + 1,
      activeTrouble: null,
    },
  };
}

export function moveToNextHouse(state: GameState): {
  ok: boolean;
  state: GameState;
  reason?: string;
} {
  const stats = computeHouseStats(state);
  if (!stats.nextStep) {
    return { ok: false, state, reason: '이미 최고급 펜트하우스에 살고 있습니다!' };
  }
  if (stats.interiorScore < stats.nextStep.requiredScore) {
    return {
      ok: false,
      state,
      reason: `인테리어 점수가 ${stats.nextStep.requiredScore}점 이상 필요합니다.`,
    };
  }
  if (state.money < stats.nextStep.moveCost) {
    return {
      ok: false,
      state,
      reason: `이사 자금이 ${stats.nextStep.moveCost.toLocaleString()}원 이상 필요합니다.`,
    };
  }

  const next = stats.nextStep;
  const remainingMoney =
    state.money - next.moveCost + next.housewarmingBonus;

  // Carry over all existing furniture and spread them cleanly in the bigger house
  const relocated: PlacedFurniture[] = [];
  for (const item of state.furniture) {
    // Keep position if valid in new grid, otherwise find nearest free spot
    if (
      canPlaceFurniture(next.step, relocated, {
        ...item,
      })
    ) {
      relocated.push(item);
    } else {
      const spot = findFreeGridSpot(
        next.step,
        relocated,
        item.category,
        item.tier,
        item.rotation,
      );
      if (spot) {
        relocated.push({
          ...item,
          gx: spot.gx,
          gz: spot.gz,
          rotation: spot.rotation,
        });
      }
    }
  }

  return {
    ok: true,
    state: {
      ...state,
      houseStep: next.step,
      money: remainingMoney,
      totalEarned: state.totalEarned + next.housewarmingBonus,
      furniture: relocated,
      activeTrouble: null,
      penthouseCleared: next.step === 4,
      houseDurability: 100,
    },
  };
}

export function getNextSeason(current: Season): Season {
  const idx = SEASON_ORDER.indexOf(current);
  return SEASON_ORDER[(idx + 1) % SEASON_ORDER.length];
}

export function advanceSeason(state: GameState): GameState {
  return {
    ...state,
    season: getNextSeason(state.season),
  };
}

const SEASON_WEATHER_POOLS: Record<Season, WeatherKind[]> = {
  spring: ['clear', 'rain', 'hail', 'rain', 'thunder'],
  summer: ['clear', 'rain', 'typhoon', 'thunder', 'typhoon'],
  autumn: ['clear', 'rain', 'typhoon', 'hail', 'clear'],
  winter: ['clear', 'hail', 'thunder', 'hail', 'rain'],
};

export function pickNextWeather(
  season: Season,
  currentWeather: WeatherKind,
  rng: () => number = Math.random,
): WeatherKind {
  // Always cycle back to clear after a disaster so the player gets breathing room
  if (currentWeather !== 'clear') {
    return 'clear';
  }
  const disasters = SEASON_WEATHER_POOLS[season].filter((w) => w !== 'clear');
  if (disasters.length === 0) return 'rain';
  return disasters[Math.floor(rng() * disasters.length)];
}

export function applyWeatherDamage(
  state: GameState,
  damage: number,
): GameState {
  if (damage <= 0) return state;
  const nextDurability = Math.max(
    10,
    Math.min(100, Math.round((state.houseDurability - damage) * 10) / 10),
  );
  if (nextDurability === state.houseDurability) return state;
  return {
    ...state,
    houseDurability: nextDurability,
  };
}

export function transitionWeather(
  state: GameState,
  nextWeather: WeatherKind,
): GameState {
  const prevSpec = getWeatherSpec(state.weather);
  const nextSpec = getWeatherSpec(nextWeather);
  const survivedIncrement =
    prevSpec.isDisaster && !nextSpec.isDisaster ? 1 : 0;

  let nextState: GameState = {
    ...state,
    weather: nextWeather,
    disastersSurvived: state.disastersSurvived + survivedIncrement,
  };

  if (nextSpec.isDisaster && nextSpec.burstDamage > 0) {
    nextState = applyWeatherDamage(nextState, nextSpec.burstDamage);
  }
  return nextState;
}

export function repairHouse(state: GameState): {
  ok: boolean;
  state: GameState;
  cost: number;
  restored: number;
  reason?: string;
} {
  const missing = Math.max(0, 100 - Math.round(state.houseDurability));
  if (missing <= 0) {
    return {
      ok: false,
      state,
      cost: 0,
      restored: 0,
      reason: '집 상태가 이미 완벽합니다!',
    };
  }

  const cost = computeRepairCost(state);
  return {
    ok: true,
    cost,
    restored: missing,
    state: {
      ...state,
      money: Math.max(0, state.money - cost),
      houseDurability: 100,
      repairsCompleted: state.repairsCompleted + 1,
    },
  };
}

export const SAVE_STORAGE_KEY = 'my_home_sim_save_v1';

export function serializeSave(state: GameState): string {
  return JSON.stringify(state);
}

export function parseSave(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (
      typeof parsed.houseStep !== 'number' ||
      parsed.houseStep < 1 ||
      parsed.houseStep > 4 ||
      typeof parsed.money !== 'number' ||
      !Array.isArray(parsed.furniture)
    ) {
      return null;
    }
    const validSeasons: Season[] = ['spring', 'summer', 'autumn', 'winter'];
    const validWeather: WeatherKind[] = [
      'clear',
      'rain',
      'typhoon',
      'hail',
      'thunder',
    ];
    const season: Season =
      parsed.season && validSeasons.includes(parsed.season)
        ? parsed.season
        : 'spring';
    const weather: WeatherKind =
      parsed.weather && validWeather.includes(parsed.weather)
        ? parsed.weather
        : 'clear';
    const houseDurability =
      typeof parsed.houseDurability === 'number'
        ? Math.max(10, Math.min(100, parsed.houseDurability))
        : 100;

    return {
      houseStep: parsed.houseStep as 1 | 2 | 3 | 4,
      money: Math.max(0, Math.round(parsed.money)),
      totalEarned: Math.max(0, Math.round(parsed.totalEarned ?? parsed.money)),
      troublesSolved: Math.max(0, Math.round(parsed.troublesSolved ?? 0)),
      furniture: parsed.furniture,
      activeTrouble: parsed.activeTrouble ?? null,
      penthouseCleared: Boolean(parsed.penthouseCleared),
      nextIdCounter: Math.max(10, Number(parsed.nextIdCounter ?? 10)),
      tutorialStep:
        typeof parsed.tutorialStep === 'number' &&
        parsed.tutorialStep >= 0 &&
        parsed.tutorialStep <= 4
          ? (parsed.tutorialStep as 0 | 1 | 2 | 3 | 4)
          : 4,
      season,
      weather,
      houseDurability,
      repairsCompleted: Math.max(0, Math.round(parsed.repairsCompleted ?? 0)),
      disastersSurvived: Math.max(
        0,
        Math.round(parsed.disastersSurvived ?? 0),
      ),
    };
  } catch {
    return null;
  }
}
