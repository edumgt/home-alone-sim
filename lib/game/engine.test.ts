import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceSeason,
  advanceTutorialStep,
  applyWeatherDamage,
  buyNewFurniture,
  canPlaceFurniture,
  canStartWorkout,
  completeWorkout,
  computeHouseStats,
  createInitialGameState,
  createTroubleEvent,
  getNextSeason,
  movePlacedFurniture,
  moveToNextHouse,
  parseSave,
  pickNextWeather,
  recoverEnergy,
  repairHouse,
  resolveActiveTrouble,
  sanitizeCharacterProfile,
  serializeSave,
  skipTutorial,
  transitionWeather,
  upgradePlacedFurniture,
} from './engine';

test('initial state has starter furniture on valid non-overlapping tiles', () => {
  const state = createInitialGameState();
  assert.equal(state.houseStep, 1);
  assert.equal(state.tutorialStep, 0);
  assert.equal(state.season, 'spring');
  assert.equal(state.weather, 'clear');
  assert.equal(state.houseDurability, 100);
  assert.equal(state.furniture.length, 3);
  for (const item of state.furniture) {
    assert.equal(
      canPlaceFurniture(state.houseStep, state.furniture, item),
      true,
      `Starter item ${item.id} should be validly placed`,
    );
  }
});

test('tutorial advances sequentially with bonuses and can be skipped', () => {
  let state = createInitialGameState();
  const wrongOrder = advanceTutorialStep(state, 2);
  assert.equal(wrongOrder.advanced, false);

  const step0 = advanceTutorialStep(state, 0);
  assert.equal(step0.advanced, true);
  assert.ok(step0.bonus > 0);
  state = step0.state;
  assert.equal(state.tutorialStep, 1);

  const skipped = skipTutorial(state);
  assert.equal(skipped.tutorialStep, 4);
});

test('cannot place furniture out of bounds or overlapping another item', () => {
  const state = createInitialGameState();
  // Out of 6x6 bounds
  assert.equal(
    canPlaceFurniture(state.houseStep, state.furniture, {
      category: 'chair',
      tier: 1,
      gx: 6,
      gz: 0,
      rotation: 0,
    }),
    false,
  );
  // Overlapping starter TV at (2, 0) size 2x1
  assert.equal(
    canPlaceFurniture(state.houseStep, state.furniture, {
      category: 'chair',
      tier: 1,
      gx: 3,
      gz: 0,
      rotation: 0,
    }),
    false,
  );
});

test('buying and upgrading furniture increases interior score and deducts money', () => {
  let state = createInitialGameState();
  state.money = 100000;
  const beforeScore = computeHouseStats(state).interiorScore;

  const bought = buyNewFurniture(state, 'lamp');
  assert.equal(bought.ok, true);
  state = bought.state;
  assert.equal(state.money, 84000);

  const upgraded = upgradePlacedFurniture(state, bought.placedId!);
  assert.equal(upgraded.ok, true);
  state = upgraded.state;
  assert.equal(state.money, 42000);

  const afterScore = computeHouseStats(state).interiorScore;
  assert.ok(afterScore > beforeScore);
});

test('moving and rotating furniture updates coordinates when free and rejects collisions', () => {
  const state = createInitialGameState();
  const chair = state.furniture.find((f) => f.category === 'chair')!;
  const moved = movePlacedFurniture(state, chair.id, 5, 5, 2);
  assert.equal(moved.ok, true);
  const updatedChair = moved.state.furniture.find((f) => f.id === chair.id)!;
  assert.equal(updatedChair.gx, 5);
  assert.equal(updatedChair.gz, 5);
  assert.equal(updatedChair.rotation, 2);

  // Collide with TV at (2, 0)
  const blocked = movePlacedFurniture(moved.state, chair.id, 2, 0, 0);
  assert.equal(blocked.ok, false);
});

test('trouble spawns and resolving it pays reward scaled by house comfort', () => {
  const state = createInitialGameState();
  const trouble = createTroubleEvent(state, () => 0.1, 1000);
  assert.ok(trouble);
  assert.ok(trouble.baseReward > 0);

  const withTrouble = { ...state, activeTrouble: trouble };
  const resolved = resolveActiveTrouble(withTrouble);
  assert.equal(resolved.ok, true);
  assert.equal(resolved.earned, trouble.baseReward);
  assert.equal(resolved.state.troublesSolved, 1);
  assert.equal(resolved.state.activeTrouble, null);
  assert.equal(resolved.state.money, state.money + trouble.baseReward);
});

test('moving to next house requires score and money and expands grid', () => {
  let state = createInitialGameState();
  // Not enough score or money initially
  const failMove = moveToNextHouse(state);
  assert.equal(failMove.ok, false);

  // Upgrade furniture and fund move
  state.money = 400000;
  for (const f of state.furniture) {
    const up = upgradePlacedFurniture(state, f.id);
    if (up.ok) state = up.state;
  }
  const lampRes = buyNewFurniture(state, 'lamp');
  if (lampRes.ok) state = lampRes.state;

  const stats = computeHouseStats(state);
  assert.ok(stats.interiorScore >= 70);
  assert.equal(stats.canMove, true);

  const moved = moveToNextHouse(state);
  assert.equal(moved.ok, true);
  assert.equal(moved.state.houseStep, 2);
  assert.equal(moved.state.houseDurability, 100);
  assert.equal(moved.state.furniture.length, state.furniture.length);
});

test('seasons cycle spring -> summer -> autumn -> winter -> spring and weather alternates', () => {
  let state = createInitialGameState();
  assert.equal(getNextSeason('spring'), 'summer');
  assert.equal(getNextSeason('winter'), 'spring');

  state = advanceSeason(state);
  assert.equal(state.season, 'summer');
  const summerStorm = pickNextWeather('summer', 'clear', () => 0.5);
  assert.notEqual(summerStorm, 'clear');
  const recovered = pickNextWeather('summer', summerStorm, () => 0.5);
  assert.equal(recovered, 'clear');
});

test('disasters damage house durability, reduce multiplier below 65%, and repair restores to 100%', () => {
  let state = createInitialGameState();
  const intactMult = computeHouseStats(state).rewardMultiplier;

  state = transitionWeather(state, 'typhoon');
  assert.equal(state.weather, 'typhoon');
  assert.ok(state.houseDurability < 100);

  state = applyWeatherDamage(state, 35);
  assert.ok(state.houseDurability < 65);
  const damagedStats = computeHouseStats(state);
  assert.equal(damagedStats.durabilityPenaltyActive, true);
  assert.ok(damagedStats.rewardMultiplier < intactMult);
  assert.equal(damagedStats.needsRepair, true);

  const repaired = repairHouse(state);
  assert.equal(repaired.ok, true);
  assert.equal(repaired.state.houseDurability, 100);
  assert.equal(repaired.state.repairsCompleted, 1);

  // Recovering back to clear increments disastersSurvived
  const cleared = transitionWeather(repaired.state, 'clear');
  assert.equal(cleared.disastersSurvived, 1);

  // Zero-money repair still succeeds (no softlock)
  const brokeDamaged = { ...state, money: 0 };
  const freeRepair = repairHouse(brokeDamaged);
  assert.equal(freeRepair.ok, true);
  assert.equal(freeRepair.cost, 0);
  assert.equal(freeRepair.state.houseDurability, 100);
});

test('save serialization round-trips cleanly and defaults missing weather/season fields', () => {
  const state = createInitialGameState();
  const raw = serializeSave(state);
  const restored = parseSave(raw);
  assert.ok(restored);
  assert.equal(restored.houseStep, state.houseStep);
  assert.equal(restored.money, state.money);
  assert.equal(restored.season, 'spring');
  assert.equal(restored.houseDurability, 100);

  const legacy = JSON.stringify({
    houseStep: 2,
    money: 12000,
    furniture: state.furniture,
  });
  const legacyParsed = parseSave(legacy);
  assert.ok(legacyParsed);
  assert.equal(legacyParsed.season, 'spring');
  assert.equal(legacyParsed.weather, 'clear');
  assert.equal(legacyParsed.houseDurability, 100);
  assert.equal(legacyParsed.fitnessLevel, 1);
  assert.equal(legacyParsed.energy, 100);
  assert.ok(legacyParsed.character.name.length > 0);
});

test('character profile sanitization handles custom and invalid values safely', () => {
  const custom = sanitizeCharacterProfile({
    presetId: 'custom',
    name: '  태양 홈트러  ',
    hairStyle: 'ponytail',
    hairColor: '#4a3225',
    topColor: 'invalid-color',
    bodyBuild: 'broad',
    hasHeadband: true,
  });
  assert.equal(custom.name, '태양 홈트러');
  assert.equal(custom.hairStyle, 'ponytail');
  assert.equal(custom.bodyBuild, 'broad');
  assert.equal(custom.hasHeadband, true);
  assert.match(custom.topColor, /^#[0-9a-fA-F]{6}$/);
});

test('home training grants XP, levels up fitness, pays rewards, and respects energy', () => {
  let state = createInitialGameState();
  const baseMult = computeHouseStats(state).rewardMultiplier;

  assert.equal(canStartWorkout(state, 'squat').ok, true);
  for (let i = 0; i < 3; i++) {
    const res = completeWorkout(state, 'pushup'); // 40 XP each -> 120 XP levels up at 100
    assert.equal(res.ok, true);
    state = res.state;
  }

  assert.equal(state.workoutsCompleted, 3);
  assert.ok(state.fitnessLevel >= 2);
  assert.ok(state.money > 28000);
  assert.ok(state.energy < 100);
  assert.ok(computeHouseStats(state).rewardMultiplier > baseMult);

  const lowEnergy = { ...state, energy: 5 };
  assert.equal(canStartWorkout(lowEnergy, 'pushup').ok, false);

  const rested = recoverEnergy(lowEnergy, 50);
  assert.equal(rested.energy, 55);
  assert.equal(canStartWorkout(rested, 'pushup').ok, true);
});


