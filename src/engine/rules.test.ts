import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySonarPing,
  bearingRangeToCartesian,
  cartesianToBearingDeg,
  computeDecayedAlpha,
  createBlip,
  DECOY_VANISH_RADIUS,
  didSweepCrossAngle,
  evaluateBlastHits,
  MIN_BLIP_ALPHA,
  stepBlipMotion,
} from './radarMath';
import { computeStationStats, DEFAULT_UPGRADES, getNextUpgradeCost } from '../data/upgrades';
import { SHIFTS } from '../data/shifts';
import type { AcousticLure } from '../types/game';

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

import {
  createBossEntity,
  disruptBossWithLure,
  disruptBossWithPing,
  evaluateBossBlastHit,
  stepBossEntity,
} from './radarMath';
import {
  createBlankScenario,
  exportScenarioJson,
  importScenarioJson,
  scenarioToShiftDefinition,
} from '../ui/ScenarioManager';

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

