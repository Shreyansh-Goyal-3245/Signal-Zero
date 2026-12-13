import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySonarPing,
  bearingRangeToCartesian,
  cartesianToBearingDeg,
  computeDecayedAlpha,
  createBlip,
  createBossEntity,
  DECOY_VANISH_RADIUS,
  didSweepCrossAngle,
  disruptBossWithLure,
  disruptBossWithPing,
  evaluateBlastHits,
  evaluateBossBlastHit,
  evaluateEmpShockwave,
  isAngleInBlindSpot,
  MIN_BLIP_ALPHA,
  stepBlipMotion,
  stepBossEntity,
  stepRailTorpedo,
} from './radarMath';
import {
  computeBasePowerRating,
  computeStationStats,
  DEFAULT_UNLOCKED_TOOLS,
  DEFAULT_UPGRADES,
  getNextUpgradeCost,
} from '../data/upgrades';
import { createEndlessWaveShift, generateShiftContracts, SHIFTS } from '../data/shifts';
import {
  createBlankScenario,
  exportScenarioJson,
  importScenarioJson,
  scenarioToShiftDefinition,
} from '../ui/ScenarioManager';
import type { AcousticLure, RailTorpedo, SonarBuoy } from '../types/game';

test('cartesianToBearingDeg maps cardinal axes clockwise from North', () => {
  assert.equal(Math.round(cartesianToBearingDeg(0, -1)), 0);
  assert.equal(Math.round(cartesianToBearingDeg(1, 0)), 90);
  assert.equal(Math.round(cartesianToBearingDeg(0, 1)), 180);
  assert.equal(Math.round(cartesianToBearingDeg(-1, 0)), 270);
});

test('didSweepCrossAngle handles wrap-around past 360 degrees', () => {
  assert.equal(didSweepCrossAngle(350, 20, 5), true);
  assert.equal(didSweepCrossAngle(350, 20, 355), true);
  assert.equal(didSweepCrossAngle(350, 20, 340), false);
  assert.equal(didSweepCrossAngle(10, 15, 22), true);
  assert.equal(didSweepCrossAngle(10, 15, 40), false);
});

test('computeDecayedAlpha snaps to 1.0 at t=0 and decays to 0.08 over 3.5s', () => {
  assert.equal(computeDecayedAlpha(0), 1.0);
  const mid = computeDecayedAlpha(1.75);
  assert.ok(mid > MIN_BLIP_ALPHA && mid < 0.6);
  assert.equal(computeDecayedAlpha(3.5), MIN_BLIP_ALPHA);
  assert.equal(computeDecayedAlpha(10), MIN_BLIP_ALPHA);
});

test('applySonarPing illuminates and identifies blips within radius and boosts Stalkers', () => {
  const stalker = createBlip(1, 'STALKER', 90);
  const farPos = bearingRangeToCartesian(270, 0.9);
  const leviathan = createBlip(2, 'LEVIATHAN', 270);
  leviathan.x = farPos.x;
  leviathan.y = farPos.y;

  const res = applySonarPing([stalker, leviathan], stalker.x, stalker.y, 0.32);
  assert.deepEqual(res.identifiedIds, [1]);
  assert.equal(stalker.identified, true);
  assert.equal(stalker.alpha, 1.0);
  assert.ok(stalker.pingBoostTimer > 0);
  assert.equal(leviathan.identified, false);
});

test('evaluateBlastHits damages Leviathan (2 HP), kills Stalker, and penalizes Friendly fire', () => {
  const leviathan = createBlip(1, 'LEVIATHAN', 0);
  leviathan.x = 0.2;
  leviathan.y = 0.2;

  const stalker = createBlip(2, 'STALKER', 0);
  stalker.x = 0.22;
  stalker.y = 0.22;

  const friendly = createBlip(3, 'FRIENDLY', 0);
  friendly.x = 0.21;
  friendly.y = 0.2;

  // First Tier-0 blast (damage = 1) should damage Leviathan, kill Stalker (+40), hit Friendly (-30)
  const hit1 = evaluateBlastHits([leviathan, stalker, friendly], 0.21, 0.21, 0.09, 1);
  assert.deepEqual(hit1.damagedIds, [1]);
  assert.deepEqual(hit1.killedIds, [2]);
  assert.deepEqual(hit1.friendlyHitIds, [3]);
  assert.equal(hit1.kills, 1);
  assert.equal(hit1.salvageDelta, 40 - 30);
  assert.equal(leviathan.hp, 1);
  assert.equal(leviathan.dying, false);

  // Second blast finishes Leviathan (+65)
  const hit2 = evaluateBlastHits([leviathan, stalker, friendly], 0.2, 0.2, 0.09, 1);
  assert.deepEqual(hit2.killedIds, [1]);
  assert.equal(hit2.salvageDelta, 65);
  assert.equal(leviathan.dying, true);
});

test('DECOY vanishes harmlessly at inner 25% ring without dealing hull damage', () => {
  const decoy = createBlip(10, 'DECOY', 45);
  const pos = bearingRangeToCartesian(45, DECOY_VANISH_RADIUS + 0.01);
  decoy.x = pos.x;
  decoy.y = pos.y;

  const step = stepBlipMotion(decoy, 0.5, []);
  assert.equal(step.vanishedHarmlessly, true);
  assert.equal(step.reachedStation, false);
  assert.equal(step.hullDamage, 0);
});

test('STALKER diverts toward nearby Acoustic Lure instead of center', () => {
  const stalker = createBlip(11, 'STALKER', 0);
  stalker.x = 0;
  stalker.y = -0.6;

  const lure: AcousticLure = {
    id: 1,
    x: 0.3,
    y: -0.6,
    ttl: 5,
    maxTtl: 7,
    attractRadius: 0.45,
    pulsePhase: 0,
    slowPower: 0,
  };

  stepBlipMotion(stalker, 0.5, [lure]);
  assert.ok(stalker.x > 0.01, 'Stalker should move East toward the lure');
});

test('upgrades scale station stats and shifts cover all 7 nights', () => {
  const base = computeStationStats(DEFAULT_UPGRADES);
  assert.equal(base.sweepSpeedDegPerSec, 90);
  assert.equal(base.maxEnergy, 100);
  assert.equal(base.energyRegenPerSec, 6);
  assert.equal(base.maxHull, 100);
  assert.equal(base.interceptorDamage, 1);

  const upgraded = computeStationStats({
    sweep_motor: 2,
    reactor_caps: 2,
    interceptor_thrusters: 2,
    hull_reinforcement: 1,
  });
  assert.equal(upgraded.sweepSpeedDegPerSec, 126);
  assert.equal(upgraded.maxEnergy, 150);
  assert.equal(upgraded.energyRegenPerSec, 9);
  assert.equal(upgraded.interceptorDamage, 2);
  assert.equal(upgraded.maxHull, 120);

  assert.equal(getNextUpgradeCost('sweep_motor', 0), 75);
  assert.equal(getNextUpgradeCost('sweep_motor', 4), null);
  assert.equal(SHIFTS.length, 7);
  assert.equal(SHIFTS[3].bossEncounter?.bossId, 'SIREN_MATRIARCH');
  assert.equal(SHIFTS[6].bossEncounter?.bossId, 'APEX_DREDGER');
});

test('Boss multi-phase shield is broken by Ping or Lure and deflects shielded blasts', () => {
  const boss = createBossEntity(99, 'SIREN_MATRIARCH', 0);
  assert.equal(boss.phase, 1);
  assert.equal(boss.hp, 6);

  // Deal 2 hits to drop HP from 6 -> 4 (entering Phase 2 & engaging shield)
  const h1 = evaluateBossBlastHit(boss, boss.x, boss.y, 0.1, 2);
  assert.equal(h1.hit, true);
  assert.equal(h1.phaseChanged, true);
  assert.equal(boss.phase, 2);
  assert.equal(boss.shielded, true);

  // Shielded blast gets deflected with 0 damage
  const deflected = evaluateBossBlastHit(boss, boss.x, boss.y, 0.1, 2);
  assert.equal(deflected.deflected, true);
  assert.equal(boss.hp, 4);

  // Sonar Ping shatters the boss shield
  const pingRes = disruptBossWithPing(boss, boss.x, boss.y, 0.32);
  assert.equal(pingRes.shieldBroken, true);
  assert.equal(boss.shielded, false);

  // Acoustic Lure can also break a boss shield
  boss.shielded = true;
  const lureRes = disruptBossWithLure(boss, boss.x + 0.1, boss.y, 0.45);
  assert.equal(lureRes.shieldBroken, true);
  assert.equal(boss.shielded, false);
});

test('Boss telegraph and special action cycle triggers after actionTimer expires', () => {
  const boss = createBossEntity(100, 'APEX_DREDGER', 90);
  boss.actionTimer = 0.2;
  const s1 = stepBossEntity(boss, 0.3, [], 1);
  assert.ok(s1.startedTelegraph !== null);
  assert.ok(boss.pendingAction !== null);

  const s2 = stepBossEntity(boss, 0.9, [], 1);
  assert.ok(s2.triggeredAction !== null);
  assert.equal(boss.pendingAction, null);
});

test('ScenarioManager exports, imports, and compiles custom ShiftDefinitions cleanly', () => {
  const scenario = createBlankScenario();
  scenario.codeName = 'ABYSSAL TEST';
  scenario.bossId = 'APEX_DREDGER';
  scenario.modifiers.thermoclineInterference = true;

  const exported = exportScenarioJson(scenario);
  const reimported = importScenarioJson(exported);
  assert.equal(reimported.codeName, 'ABYSSAL TEST');
  assert.equal(reimported.bossId, 'APEX_DREDGER');
  assert.equal(reimported.modifiers.thermoclineInterference, true);

  const shift = scenarioToShiftDefinition(reimported);
  assert.equal(shift.isCustom, true);
  assert.equal(shift.bossEncounter?.bossId, 'APEX_DREDGER');
});

test('MIMIC spoofs Friendly on first ping and unmasks on 2nd ping (or 1st ping with Tier 2+ Ping Power)', () => {
  const mimicA = createBlip(201, 'MIMIC', 45);
  const res1 = applySonarPing([mimicA], mimicA.x, mimicA.y, 0.35, 0, false);
  assert.equal(res1.exposedMimicIds.length, 0);
  assert.equal(mimicA.identified, true);
  assert.equal(mimicA.mimicExposed, false);

  const res2 = applySonarPing([mimicA], mimicA.x, mimicA.y, 0.35, 0, false);
  assert.deepEqual(res2.exposedMimicIds, [201]);
  assert.equal(mimicA.mimicExposed, true);

  const mimicB = createBlip(202, 'MIMIC', 120);
  const resInstant = applySonarPing([mimicB], mimicB.x, mimicB.y, 0.35, 0.8, true);
  assert.deepEqual(resInstant.exposedMimicIds, [202]);
  assert.equal(mimicB.mimicExposed, true);
  assert.ok((mimicB.stunTimer ?? 0) > 0);
});

test('MINE_LAYER drops mines periodically and MINE deals hull damage on arrival', () => {
  const layer = createBlip(203, 'MINE_LAYER', 90);
  layer.mineDropTimer = 0.2;
  const step = stepBlipMotion(layer, 0.5, []);
  assert.equal(step.shouldDropMine, true);

  const mine = createBlip(204, 'MINE', 90);
  const closePos = bearingRangeToCartesian(90, 0.055);
  mine.x = closePos.x;
  mine.y = closePos.y;
  const mineStep = stepBlipMotion(mine, 0.5, []);
  assert.equal(mineStep.reachedStation, true);
  assert.equal(mineStep.hullDamage, 18);
});

test('SectorBlindSpot speeds decay and SonarBuoy keeps blips illuminated', () => {
  const blindSpot = { centerBearingDeg: 45, halfSpanDeg: 30, label: 'THERMAL SHADOW' };
  assert.equal(isAngleInBlindSpot(50, blindSpot), true);
  assert.equal(isAngleInBlindSpot(180, blindSpot), false);

  const blipInBlind = createBlip(205, 'STALKER', 45);
  blipInBlind.timeSinceRevealed = 0;
  stepBlipMotion(blipInBlind, 1.0, [], 1, { blindSpot, decayDurationSec: 3.5 });
  const blindAlpha = blipInBlind.alpha;

  const normalBlip = createBlip(215, 'STALKER', 180);
  normalBlip.timeSinceRevealed = 0;
  stepBlipMotion(normalBlip, 1.0, [], 1, { blindSpot, decayDurationSec: 3.5 });
  assert.ok(blindAlpha < normalBlip.alpha);

  const buoyBlip = createBlip(216, 'STALKER', 45);
  buoyBlip.timeSinceRevealed = 3.0;
  const buoy: SonarBuoy = {
    id: 1,
    x: buoyBlip.x,
    y: buoyBlip.y,
    ttl: 10,
    maxTtl: 20,
    revealRadius: 0.25,
    pulsePhase: 0,
  };
  stepBlipMotion(buoyBlip, 0.5, [], 1, { buoys: [buoy], blindSpot, decayDurationSec: 3.5 });
  assert.equal(buoyBlip.alpha, 1.0);
  assert.equal(buoyBlip.timeSinceRevealed, 0);
});

test('Rail Torpedo pierces Hostiles & Mines while sparing Friendlies', () => {
  const stalker = createBlip(206, 'STALKER', 0);
  stalker.x = 0;
  stalker.y = -0.35;

  const friendly = createBlip(207, 'FRIENDLY', 0);
  friendly.x = 0;
  friendly.y = -0.4;

  const torpedo: RailTorpedo = {
    id: 1,
    x: 0,
    y: -0.25,
    dirX: 0,
    dirY: -1,
    speed: 1.5,
    damage: 3,
    hitRadius: 0.06,
    hitIds: [],
    trail: [],
    age: 0,
  };

  const res = stepRailTorpedo(torpedo, [stalker, friendly], null, 0.2);
  assert.deepEqual(res.outcome.killedIds, [206]);
  assert.equal(friendly.dying, false);
  assert.equal(friendly.hp, 1);
});

test('EMP Shockwave clears mines, stuns/damages hostiles, and protects Friendlies', () => {
  const mine = createBlip(208, 'MINE', 0);
  mine.x = 0.2;
  mine.y = 0;

  const leviathan = createBlip(209, 'LEVIATHAN', 180);
  leviathan.x = -0.25;
  leviathan.y = 0;

  const friendly = createBlip(210, 'FRIENDLY', 90);
  friendly.x = 0;
  friendly.y = 0.2;

  const emp = evaluateEmpShockwave([mine, leviathan, friendly], null, 0.45, 1, 2.0);
  assert.deepEqual(emp.killedIds, [208]);
  assert.ok(emp.stunnedIds.includes(209));
  assert.equal(leviathan.hp, 1);
  assert.ok((leviathan.stunTimer ?? 0) >= 2.0);
  assert.equal(friendly.hp, 1);
  assert.equal(friendly.dying, false);
});

test('Endless mode scaling, shift contracts, and expanded upgrade tiers compute cleanly', () => {
  const w3 = createEndlessWaveShift(3);
  assert.equal(w3.isEndless, true);
  assert.equal(w3.bossEncounter?.bossId, 'SIREN_MATRIARCH');

  const contracts = generateShiftContracts(SHIFTS[0]);
  assert.equal(contracts.length, 2);

  const maxedStats = computeStationStats({
    radar_clarity: 4,
    ping_range: 4,
    ping_power: 2,
    interceptor_damage: 4,
    base_turret: 3,
    base_shield: 2,
    torpedo_launcher: 2,
  });
  assert.equal(maxedStats.blipDecayDurationSec, 6.7);
  assert.equal(maxedStats.pingMimicOneShot, true);
  assert.equal(maxedStats.interceptorDamage, 5);
  assert.equal(maxedStats.turretDamage, 2);
  assert.equal(maxedStats.maxShield, 50);
  assert.equal(maxedStats.torpedoDamage, 4);

  const rating = computeBasePowerRating(
    { base_turret: 2, base_shield: 2 },
    [...DEFAULT_UNLOCKED_TOOLS, 'TORPEDO'],
    ['EMP_BURST']
  );
  assert.ok(rating > 200);
});

test('Auto-turret precision hits unshielded Bosses and Lure slow reduces hostile speed', () => {
  const boss = createBossEntity(301, 'APEX_DREDGER', 0);
  boss.x = 0.22;
  boss.y = 0;
  boss.shielded = false;
  const startHp = boss.hp;

  const tHit = evaluateBossBlastHit(boss, boss.x, boss.y, 0.06, 2);
  assert.equal(tHit.hit, true);
  assert.equal(tHit.deflected, false);
  assert.equal(boss.hp, startHp - 2);

  const stalker = createBlip(302, 'STALKER', 180);
  stalker.x = 0.25;
  stalker.y = 0.25;
  const lure: AcousticLure = {
    id: 5,
    x: 0.25,
    y: 0.1,
    ttl: 6,
    maxTtl: 8,
    attractRadius: 0.45,
    pulsePhase: 0,
    slowPower: 1.6,
  };
  stepBlipMotion(stalker, 0.2, [lure], 1);
  assert.ok((stalker.slowTimer ?? 0) >= 1.4, 'Lure slowPower should apply slowTimer to Stalker');

  const fullStats = computeStationStats({
    lure_potency: 4,
    buoy_array: 4,
    emp_burst: 4,
    overclock_surge: 4,
    nanite_seal: 4,
  });
  assert.ok(fullStats.lureRadius > 0.65);
  assert.ok(fullStats.buoyDurationSec === 42);
  assert.equal(fullStats.empDamage, 3);
  assert.equal(fullStats.overclockDurationSec, 12);
  assert.equal(fullStats.naniteHealAmount, 58);
});

import {
  applyRadialDeadzone,
  cycleWrappedIndex,
  formatGamepadDisplayName,
  scoreSpatialFocusCandidate,
  stepRadarCursor,
} from './gamepadMath';
import { XBOX_TUTORIAL_STEPS } from '../data/cutscenes';

test('Xbox controller radial deadzone filters stick drift and curves analog deflection', () => {
  const drift = applyRadialDeadzone(0.08, -0.1);
  assert.equal(drift.x, 0);
  assert.equal(drift.y, 0);

  const half = applyRadialDeadzone(0.58, 0);
  assert.ok(half.x > 0.1 && half.x < 0.5);

  const full = applyRadialDeadzone(1, 0);
  assert.ok(Math.abs(full.x - 1) < 1e-6);
  assert.equal(full.y, 0);
});

test('stepRadarCursor smoothly moves aiming reticle and clamps to radar disc', () => {
  const moved = stepRadarCursor(0, 0, 1, 0, 0.2, 1.0, 0.98);
  assert.equal(moved.moved, true);
  assert.ok(Math.abs(moved.x - 0.2) < 1e-6);

  const clamped = stepRadarCursor(0.95, 0.95, 1, 1, 0.5, 1.0, 0.98);
  assert.ok(Math.hypot(clamped.x, clamped.y) <= 0.9801);
});

test('spatial focus navigation picks aligned Xbox menu targets and wraps tool cycling', () => {
  const origin = { left: 100, top: 100, width: 120, height: 40, right: 220, bottom: 140 };
  const alignedBelow = { left: 100, top: 170, width: 120, height: 40, right: 220, bottom: 210 };
  const diagonalBelow = { left: 260, top: 170, width: 120, height: 40, right: 380, bottom: 210 };
  const above = { left: 100, top: 30, width: 120, height: 40, right: 220, bottom: 70 };

  const sAligned = scoreSpatialFocusCandidate(origin, alignedBelow, 'DOWN');
  const sDiag = scoreSpatialFocusCandidate(origin, diagonalBelow, 'DOWN');
  const sWrongDir = scoreSpatialFocusCandidate(origin, above, 'DOWN');

  assert.ok(sAligned !== null && sDiag !== null && sAligned < sDiag);
  assert.equal(sWrongDir, null);

  assert.equal(cycleWrappedIndex(0, 5, -1), 4);
  assert.equal(cycleWrappedIndex(4, 5, 1), 0);
  assert.equal(formatGamepadDisplayName('Xbox Wireless Controller (Vendor: 045e)'), 'XBOX WIRELESS CONTROLLER');
  assert.equal(XBOX_TUTORIAL_STEPS.length, 4);
  assert.ok(XBOX_TUTORIAL_STEPS.every((s) => s.actionHint.length > 0 && s.description.length > 10));
});
