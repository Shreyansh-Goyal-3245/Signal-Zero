import { ENTITY_BLUEPRINTS, FRIENDLY_PENALTY, FRIENDLY_SPARE_BONUS } from '../data/entities';
import type { AcousticLure, EntityArchetype, RadarBlip } from '../types/game';

export const STATION_IMPACT_RADIUS = 0.065;
export const DECOY_VANISH_RADIUS = 0.25;
export const RADAR_MAX_KM = 5.0;
export const MIN_BLIP_ALPHA = 0.08;
export const BLIP_DECAY_DURATION = 3.5;
export const SONAR_PING_RADIUS = 0.32;
export const ABILITY_COSTS = {
  PING: 20,
  INTERCEPTOR: 35,
  LURE: 30,
} as const;
export const ABILITY_COOLDOWNS = {
  PING: 1.5,
  INTERCEPTOR: 3.0,
  LURE: 8.0,
} as const;

export function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

/**
 * Bearing where 0° is North (0, -1), 90° is East (1, 0), clockwise.
 */
export function cartesianToBearingDeg(x: number, y: number): number {
  const rad = Math.atan2(x, -y);
  return normalizeDeg((rad * 180) / Math.PI);
}

export function bearingRangeToCartesian(bearingDeg: number, range: number): { x: number; y: number } {
  const rad = (bearingDeg * Math.PI) / 180;
  return {
    x: Math.sin(rad) * range,
    y: -Math.cos(rad) * range,
  };
}

/**
 * Returns true if a clockwise sweep moving from prevDeg to prevDeg + deltaDeg (deltaDeg > 0)
 * crossed targetDeg.
 */
export function didSweepCrossAngle(prevDeg: number, deltaDeg: number, targetDeg: number): boolean {
  if (deltaDeg <= 0) return false;
  if (deltaDeg >= 360) return true;
  const start = normalizeDeg(prevDeg);
  const target = normalizeDeg(targetDeg);
  const rel = normalizeDeg(target - start);
  return rel <= deltaDeg;
}

export function computeDecayedAlpha(timeSinceRevealed: number): number {
  if (timeSinceRevealed <= 0) return 1.0;
  if (timeSinceRevealed >= BLIP_DECAY_DURATION) return MIN_BLIP_ALPHA;
  const t = timeSinceRevealed / BLIP_DECAY_DURATION;
  // Smooth exponential-feel curve from 1.0 down to 0.08
  return MIN_BLIP_ALPHA + (1.0 - MIN_BLIP_ALPHA) * Math.pow(1 - t, 1.8);
}

export function createBlip(
  id: number,
  archetype: EntityArchetype,
  bearingDeg: number,
  phaseOffset = 0
): RadarBlip {
  const bp = ENTITY_BLUEPRINTS[archetype];
  const spawnRange = archetype === 'FRIENDLY' ? 0.98 : 0.96;
  const pos = bearingRangeToCartesian(bearingDeg, spawnRange);

  let chordTargetX = 0;
  let chordTargetY = 0;
  if (archetype === 'FRIENDLY') {
    // Move across a chord safely away from station center
    const exitBearing = normalizeDeg(bearingDeg + 115 + (phaseOffset > 0.5 ? 25 : -25));
    const exitPos = bearingRangeToCartesian(exitBearing, 1.06);
    chordTargetX = exitPos.x;
    chordTargetY = exitPos.y;
  }

  return {
    id,
    archetype,
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 0,
    hp: bp.maxHp,
    maxHp: bp.maxHp,
    alpha: 0.45,
    timeSinceRevealed: 1.4,
    identified: false,
    pingBoostTimer: 0,
    hitFlashTimer: 0,
    phaseOffset,
    age: 0,
    headingDeg: normalizeDeg(bearingDeg + 180),
    chordTargetX,
    chordTargetY,
    telegraphTimer: 0,
    telegraphPlayed: false,
    dying: false,
    dyingTimer: 0,
    trail: [],
  };
}

export interface BlipStepResult {
  reachedStation: boolean;
  hullDamage: number;
  vanishedHarmlessly: boolean;
  friendlyEscaped: boolean;
  spareBonus: number;
}

export function stepBlipMotion(
  blip: RadarBlip,
  dt: number,
  lures: AcousticLure[],
  shiftSpeedScale = 1
): BlipStepResult {
  const bp = ENTITY_BLUEPRINTS[blip.archetype];
  blip.age += dt;
  if (blip.pingBoostTimer > 0) {
    blip.pingBoostTimer = Math.max(0, blip.pingBoostTimer - dt);
  }
  if (blip.hitFlashTimer > 0) {
    blip.hitFlashTimer = Math.max(0, blip.hitFlashTimer - dt);
  }

  if (blip.dying) {
    blip.dyingTimer = Math.max(0, blip.dyingTimer - dt);
    return {
      reachedStation: false,
      hullDamage: 0,
      vanishedHarmlessly: blip.dyingTimer <= 0,
      friendlyEscaped: false,
      spareBonus: 0,
    };
  }

  blip.timeSinceRevealed += dt;
  blip.alpha = computeDecayedAlpha(blip.timeSinceRevealed);

  // Determine attraction target
  let targetX = 0;
  let targetY = 0;
  let attractedByLure = false;

  if (blip.archetype === 'FRIENDLY') {
    targetX = blip.chordTargetX;
    targetY = blip.chordTargetY;
  } else if (blip.archetype === 'STALKER' && lures.length > 0) {
    let bestDist = Infinity;
    for (const lure of lures) {
      const d = Math.hypot(lure.x - blip.x, lure.y - blip.y);
      if (d <= lure.attractRadius && d < bestDist) {
        bestDist = d;
        targetX = lure.x;
        targetY = lure.y;
        attractedByLure = true;
      }
    }
  }

  const dx = targetX - blip.x;
  const dy = targetY - blip.y;
  const dist = Math.hypot(dx, dy);

  const dirX = dist > 0.0001 ? dx / dist : 0;
  const dirY = dist > 0.0001 ? dy / dist : 0;
  const perpX = -dirY;
  const perpY = dirX;

  let speed = bp.baseSpeed * shiftSpeedScale;
  if (blip.archetype === 'STALKER' && blip.pingBoostTimer > 0) {
    speed *= 1.45;
  }
  if (attractedByLure && dist < 0.06) {
    // Orbit around the lure beacon while lured
    speed *= 0.7;
  }

  const sway =
    bp.erraticAmp * Math.sin(blip.age * bp.erraticFreq + blip.phaseOffset * Math.PI * 2);

  if (attractedByLure && dist < 0.06) {
    blip.vx = perpX * speed;
    blip.vy = perpY * speed;
  } else {
    blip.vx = dirX * speed + perpX * sway;
    blip.vy = dirY * speed + perpY * sway;
  }

  blip.x += blip.vx * dt;
  blip.y += blip.vy * dt;
  blip.headingDeg = cartesianToBearingDeg(blip.vx, blip.vy);

  const rangeFromCenter = Math.hypot(blip.x, blip.y);

  if (blip.archetype === 'FRIENDLY') {
    const distToExit = Math.hypot(blip.chordTargetX - blip.x, blip.chordTargetY - blip.y);
    if (distToExit < 0.05 || (blip.age > 3 && rangeFromCenter > 1.07)) {
      return {
        reachedStation: false,
        hullDamage: 0,
        vanishedHarmlessly: false,
        friendlyEscaped: true,
        spareBonus: FRIENDLY_SPARE_BONUS,
      };
    }
    return {
      reachedStation: false,
      hullDamage: 0,
      vanishedHarmlessly: false,
      friendlyEscaped: false,
      spareBonus: 0,
    };
  }

  if (blip.archetype === 'DECOY' && rangeFromCenter <= DECOY_VANISH_RADIUS) {
    return {
      reachedStation: false,
      hullDamage: 0,
      vanishedHarmlessly: true,
      friendlyEscaped: false,
      spareBonus: 0,
    };
  }

  if (rangeFromCenter <= 0.16 && bp.hullDamage > 0) {
    blip.telegraphTimer += dt;
  }

  if (rangeFromCenter <= STATION_IMPACT_RADIUS && bp.hullDamage > 0) {
    return {
      reachedStation: true,
      hullDamage: bp.hullDamage,
      vanishedHarmlessly: false,
      friendlyEscaped: false,
      spareBonus: 0,
    };
  }

  return {
    reachedStation: false,
    hullDamage: 0,
    vanishedHarmlessly: false,
    friendlyEscaped: false,
    spareBonus: 0,
  };
}

export interface SonarPingResult {
  identifiedIds: number[];
  revealedCount: number;
}

export function applySonarPing(
  blips: RadarBlip[],
  pingX: number,
  pingY: number,
  pingRadius = SONAR_PING_RADIUS
): SonarPingResult {
  const identifiedIds: number[] = [];
  let revealedCount = 0;

  for (const blip of blips) {
    if (blip.dying) continue;
    const d = Math.hypot(blip.x - pingX, blip.y - pingY);
    if (d <= pingRadius) {
      blip.alpha = 1.0;
      blip.timeSinceRevealed = 0;
      revealedCount++;
      if (!blip.identified) {
        blip.identified = true;
        identifiedIds.push(blip.id);
      }
      if (blip.archetype === 'STALKER') {
        blip.pingBoostTimer = 2.2;
      }
    }
  }

  return { identifiedIds, revealedCount };
}

export interface BlastOutcome {
  salvageDelta: number;
  kills: number;
  damagedIds: number[];
  killedIds: number[];
  friendlyHitIds: number[];
  decoyHitIds: number[];
}

export function evaluateBlastHits(
  blips: RadarBlip[],
  impactX: number,
  impactY: number,
  blastRadius: number,
  damage: number
): BlastOutcome {
  let salvageDelta = 0;
  let kills = 0;
  const damagedIds: number[] = [];
  const killedIds: number[] = [];
  const friendlyHitIds: number[] = [];
  const decoyHitIds: number[] = [];

  for (const blip of blips) {
    if (blip.dying) continue;
    const d = Math.hypot(blip.x - impactX, blip.y - impactY);
    if (d <= blastRadius) {
      blip.identified = true;
      blip.alpha = 1.0;
      blip.timeSinceRevealed = 0;
      blip.hitFlashTimer = 0.12;

      if (blip.archetype === 'FRIENDLY') {
        blip.hp = 0;
        blip.dying = true;
        blip.dyingTimer = 0.35;
        salvageDelta -= FRIENDLY_PENALTY;
        friendlyHitIds.push(blip.id);
        continue;
      }

      if (blip.archetype === 'DECOY') {
        blip.hp = 0;
        blip.dying = true;
        blip.dyingTimer = 0.25;
        decoyHitIds.push(blip.id);
        continue;
      }

      blip.hp -= damage;
      if (blip.hp <= 0) {
        blip.hp = 0;
        blip.dying = true;
        blip.dyingTimer = 0.35;
        kills++;
        salvageDelta += ENTITY_BLUEPRINTS[blip.archetype].salvageReward;
        killedIds.push(blip.id);
      } else {
        damagedIds.push(blip.id);
      }
    }
  }

  return {
    salvageDelta,
    kills,
    damagedIds,
    killedIds,
    friendlyHitIds,
    decoyHitIds,
  };
}

import { BOSS_BLUEPRINTS } from '../data/bosses';
import type { BossEntity, BossId, BossPendingAction, BossPhase } from '../types/game';

export function createBossEntity(
  id: number,
  bossId: BossId,
  bearingDeg: number
): BossEntity {
  const bp = BOSS_BLUEPRINTS[bossId];
  const pos = bearingRangeToCartesian(bearingDeg, 0.9);
  return {
    id,
    bossId,
    name: bp.name,
    title: bp.title,
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 0,
    headingDeg: normalizeDeg(bearingDeg + 180),
    hp: bp.maxHp,
    maxHp: bp.maxHp,
    phase: 1,
    phaseThresholds: bp.phaseThresholds,
    alpha: 0.9,
    timeSinceRevealed: 0.2,
    identified: false,
    shielded: false,
    shieldTimer: 0,
    stunTimer: 0,
    actionTimer: 4.0,
    telegraphTimer: 0,
    pendingAction: null,
    orbitDirection: 1,
    hitFlashTimer: 0,
    age: 0,
    dying: false,
    dyingTimer: 0,
    trail: [],
  };
}

export function computeBossPhase(hp: number, thresholds: [number, number]): BossPhase {
  if (hp <= thresholds[1]) return 3;
  if (hp <= thresholds[0]) return 2;
  return 1;
}

export interface BossStepResult {
  triggeredAction: BossPendingAction;
  startedTelegraph: BossPendingAction;
  reachedStation: boolean;
  hullDamage: number;
  finishedDying: boolean;
}

export function stepBossEntity(
  boss: BossEntity,
  dt: number,
  lures: AcousticLure[],
  speedMultiplier = 1
): BossStepResult {
  const bp = BOSS_BLUEPRINTS[boss.bossId];
  boss.age += dt;
  if (boss.hitFlashTimer > 0) boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
  if (boss.stunTimer > 0) boss.stunTimer = Math.max(0, boss.stunTimer - dt);
  if (boss.shieldTimer > 0) {
    boss.shieldTimer = Math.max(0, boss.shieldTimer - dt);
    if (boss.shieldTimer === 0) boss.shielded = false;
  }

  if (boss.dying) {
    boss.dyingTimer = Math.max(0, boss.dyingTimer - dt);
    return {
      triggeredAction: null,
      startedTelegraph: null,
      reachedStation: false,
      hullDamage: 0,
      finishedDying: boss.dyingTimer <= 0,
    };
  }

  boss.timeSinceRevealed += dt;
  // Bosses stay slightly more perceptible than normal blips (floor 0.16)
  boss.alpha = Math.max(0.16, computeDecayedAlpha(boss.timeSinceRevealed));

  // Action & Telegraph state machine
  let startedTelegraph: BossPendingAction = null;
  let triggeredAction: BossPendingAction = null;

  if (boss.stunTimer <= 0) {
    if (boss.pendingAction !== null) {
      boss.telegraphTimer -= dt;
      if (boss.telegraphTimer <= 0) {
        triggeredAction = boss.pendingAction;
        boss.pendingAction = null;
        boss.actionTimer = boss.phase === 3 ? 4.4 : boss.phase === 2 ? 5.2 : 6.0;
      }
    } else {
      boss.actionTimer -= dt;
      if (boss.actionTimer <= 0) {
        let nextAction: BossPendingAction = 'MINION_SURGE';
        if (boss.bossId === 'SIREN_MATRIARCH') {
          if (boss.phase === 1) {
            nextAction = Math.floor(boss.age) % 2 === 0 ? 'DECOY_BURST' : 'MINION_SURGE';
          } else if (boss.phase === 2) {
            boss.shielded = true;
            boss.shieldTimer = 7.5;
            nextAction = 'DECOY_BURST';
          } else {
            boss.shielded = true;
            boss.shieldTimer = 6.0;
            nextAction = 'SONAR_SCRAMBLE';
          }
        } else {
          // APEX_DREDGER
          if (boss.phase === 1) {
            nextAction = 'MINION_SURGE';
          } else if (boss.phase === 2) {
            boss.shielded = true;
            boss.shieldTimer = 8.0;
            nextAction = 'MINION_SURGE';
          } else {
            nextAction = Math.floor(boss.age) % 2 === 0 ? 'RADIAL_CHARGE' : 'MINION_SURGE';
          }
        }
        boss.pendingAction = nextAction;
        boss.telegraphTimer = 0.78;
        startedTelegraph = nextAction;
      }
    }
  }

  // Movement vector
  const distToCenter = Math.hypot(boss.x, boss.y);
  const toCenterX = distToCenter > 0.001 ? -boss.x / distToCenter : 0;
  const toCenterY = distToCenter > 0.001 ? -boss.y / distToCenter : 0;
  const tangentX = -toCenterY * boss.orbitDirection;
  const tangentY = toCenterX * boss.orbitDirection;

  // Check if lured away from orbit
  let luredDirX = 0;
  let luredDirY = 0;
  let isLured = false;
  for (const lure of lures) {
    const lx = lure.x - boss.x;
    const ly = lure.y - boss.y;
    const ld = Math.hypot(lx, ly);
    if (ld <= lure.attractRadius + 0.1 && ld > 0.02) {
      luredDirX = lx / ld;
      luredDirY = ly / ld;
      isLured = true;
      break;
    }
  }

  let speed = bp.baseSpeed * speedMultiplier * (boss.stunTimer > 0 ? 0.35 : 1);
  if (boss.phase === 2) speed *= 1.15;
  if (boss.phase === 3) speed *= 1.32;

  if (triggeredAction === 'RADIAL_CHARGE' || (boss.bossId === 'APEX_DREDGER' && boss.phase === 3 && boss.pendingAction === 'RADIAL_CHARGE')) {
    boss.vx = toCenterX * speed * 1.9;
    boss.vy = toCenterY * speed * 1.9;
  } else if (isLured) {
    boss.vx = luredDirX * speed * 0.9;
    boss.vy = luredDirY * speed * 0.9;
  } else {
    const desiredRange =
      boss.bossId === 'SIREN_MATRIARCH'
        ? boss.phase === 1
          ? 0.66
          : boss.phase === 2
          ? 0.54
          : 0.22
        : boss.phase === 1
        ? 0.62
        : boss.phase === 2
        ? 0.48
        : 0.16;

    const radialBias =
      distToCenter > desiredRange + 0.04
        ? 0.72
        : distToCenter < desiredRange - 0.04
        ? -0.45
        : 0.12;

    boss.vx = (toCenterX * radialBias + tangentX * 0.85) * speed;
    boss.vy = (toCenterY * radialBias + tangentY * 0.85) * speed;
  }

  boss.x += boss.vx * dt;
  boss.y += boss.vy * dt;
  boss.headingDeg = cartesianToBearingDeg(boss.vx, boss.vy);

  const nextDist = Math.hypot(boss.x, boss.y);
  if (nextDist <= STATION_IMPACT_RADIUS + 0.03) {
    // Bounce boss back to mid-range after station impact
    const pushScale = nextDist > 0.001 ? 0.56 / nextDist : 1;
    boss.x = nextDist > 0.001 ? boss.x * pushScale : 0;
    boss.y = nextDist > 0.001 ? boss.y * pushScale : -0.56;
    return {
      triggeredAction,
      startedTelegraph,
      reachedStation: true,
      hullDamage: bp.hullDamage,
      finishedDying: false,
    };
  }

  return {
    triggeredAction,
    startedTelegraph,
    reachedStation: false,
    hullDamage: 0,
    finishedDying: false,
  };
}

export function disruptBossWithPing(
  boss: BossEntity,
  pingX: number,
  pingY: number,
  pingRadius = SONAR_PING_RADIUS
): { illuminated: boolean; shieldBroken: boolean } {
  if (boss.dying) return { illuminated: false, shieldBroken: false };
  const d = Math.hypot(boss.x - pingX, boss.y - pingY);
  if (d > pingRadius + 0.04) {
    return { illuminated: false, shieldBroken: false };
  }
  boss.alpha = 1.0;
  boss.timeSinceRevealed = 0;
  boss.identified = true;
  let shieldBroken = false;
  if (boss.shielded) {
    boss.shielded = false;
    boss.shieldTimer = 0;
    boss.stunTimer = 2.0;
    boss.hitFlashTimer = 0.16;
    shieldBroken = true;
  }
  return { illuminated: true, shieldBroken };
}

export function disruptBossWithLure(
  boss: BossEntity,
  lureX: number,
  lureY: number,
  attractRadius = 0.45
): { shieldBroken: boolean; diverted: boolean } {
  if (boss.dying) return { shieldBroken: false, diverted: false };
  const d = Math.hypot(boss.x - lureX, boss.y - lureY);
  if (d > attractRadius + 0.08) {
    return { shieldBroken: false, diverted: false };
  }
  boss.orbitDirection = boss.orbitDirection === 1 ? -1 : 1;
  boss.alpha = 1.0;
  boss.timeSinceRevealed = 0;
  let shieldBroken = false;
  if (boss.shielded) {
    boss.shielded = false;
    boss.shieldTimer = 0;
    boss.stunTimer = 2.4;
    boss.hitFlashTimer = 0.16;
    shieldBroken = true;
  }
  return { shieldBroken, diverted: true };
}

export function evaluateBossBlastHit(
  boss: BossEntity,
  impactX: number,
  impactY: number,
  blastRadius: number,
  damage: number
): {
  hit: boolean;
  deflected: boolean;
  killed: boolean;
  phaseChanged: boolean;
  salvageReward: number;
} {
  if (boss.dying) {
    return { hit: false, deflected: false, killed: false, phaseChanged: false, salvageReward: 0 };
  }
  const d = Math.hypot(boss.x - impactX, boss.y - impactY);
  if (d > blastRadius + 0.045) {
    return { hit: false, deflected: false, killed: false, phaseChanged: false, salvageReward: 0 };
  }

  boss.identified = true;
  boss.alpha = 1.0;
  boss.timeSinceRevealed = 0;

  if (boss.shielded) {
    boss.hitFlashTimer = 0.08;
    return { hit: true, deflected: true, killed: false, phaseChanged: false, salvageReward: 0 };
  }

  const prevPhase = boss.phase;
  boss.hp = Math.max(0, boss.hp - damage);
  boss.hitFlashTimer = 0.14;
  boss.phase = computeBossPhase(boss.hp, boss.phaseThresholds);
  const phaseChanged = boss.phase !== prevPhase && boss.hp > 0;

  if (phaseChanged) {
    boss.shielded = true;
    boss.shieldTimer = 7.5;
    boss.actionTimer = 1.2;
  }

  if (boss.hp <= 0) {
    boss.dying = true;
    boss.dyingTimer = 0.65;
    return {
      hit: true,
      deflected: false,
      killed: true,
      phaseChanged: false,
      salvageReward: BOSS_BLUEPRINTS[boss.bossId].salvageReward,
    };
  }

  return {
    hit: true,
    deflected: false,
    killed: false,
    phaseChanged,
    salvageReward: 0,
  };
}

