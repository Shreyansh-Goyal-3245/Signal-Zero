import { BOSS_BLUEPRINTS } from '../data/bosses';
import { ENTITY_BLUEPRINTS, FRIENDLY_PENALTY, FRIENDLY_SPARE_BONUS } from '../data/entities';
import type {
  AcousticLure,
  BossEntity,
  BossId,
  BossPendingAction,
  BossPhase,
  EntityArchetype,
  RadarBlip,
  RailTorpedo,
  SectorBlindSpot,
  SonarBuoy,
} from '../types/game';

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
  BUOY: 25,
  TORPEDO: 42,
} as const;

export const ABILITY_COOLDOWNS = {
  PING: 1.5,
  INTERCEPTOR: 3.0,
  LURE: 8.0,
  BUOY: 7.0,
  TORPEDO: 4.5,
} as const;

export const SPECIAL_COSTS = {
  EMP_BURST: 45,
  OVERCLOCK: 35,
  NANITE_SEAL: 50,
} as const;

export const SPECIAL_COOLDOWNS = {
  EMP_BURST: 16.0,
  OVERCLOCK: 22.0,
  NANITE_SEAL: 24.0,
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

export function isAngleInBlindSpot(bearingDeg: number, blindSpot?: SectorBlindSpot | null): boolean {
  if (!blindSpot) return false;
  const diff = Math.abs(normalizeDeg(bearingDeg - blindSpot.centerBearingDeg + 180) - 180);
  return diff <= blindSpot.halfSpanDeg;
}

export function computeDecayedAlpha(
  timeSinceRevealed: number,
  decayDuration = BLIP_DECAY_DURATION
): number {
  if (timeSinceRevealed <= 0) return 1.0;
  if (timeSinceRevealed >= decayDuration) return MIN_BLIP_ALPHA;
  const t = timeSinceRevealed / decayDuration;
  return MIN_BLIP_ALPHA + (1.0 - MIN_BLIP_ALPHA) * Math.pow(1 - t, 1.8);
}

export function createBlip(
  id: number,
  archetype: EntityArchetype,
  bearingDeg: number,
  phaseOffset = 0,
  spawnPosOverride?: { x: number; y: number }
): RadarBlip {
  const bp = ENTITY_BLUEPRINTS[archetype];
  const spawnRange = archetype === 'FRIENDLY' ? 0.98 : archetype === 'MINE_LAYER' ? 0.94 : 0.96;
  const pos = spawnPosOverride ?? bearingRangeToCartesian(bearingDeg, spawnRange);

  let chordTargetX = 0;
  let chordTargetY = 0;
  if (archetype === 'FRIENDLY') {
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
    alpha: archetype === 'MINE' ? 0.85 : 0.45,
    timeSinceRevealed: archetype === 'MINE' ? 0.3 : 1.4,
    identified: archetype === 'MINE',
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
    mimicPingCount: 0,
    mimicExposed: archetype !== 'MIMIC',
    mineDropTimer: archetype === 'MINE_LAYER' ? 5.5 + phaseOffset * 2.5 : undefined,
    stunTimer: 0,
    slowTimer: 0,
  };
}

export interface BlipStepOptions {
  buoys?: SonarBuoy[];
  blindSpot?: SectorBlindSpot | null;
  decayDurationSec?: number;
}

export interface BlipStepResult {
  reachedStation: boolean;
  hullDamage: number;
  vanishedHarmlessly: boolean;
  friendlyEscaped: boolean;
  spareBonus: number;
  shouldDropMine: boolean;
  mimicJustExposed: boolean;
}

export function stepBlipMotion(
  blip: RadarBlip,
  dt: number,
  lures: AcousticLure[],
  shiftSpeedScale = 1,
  options: BlipStepOptions = {}
): BlipStepResult {
  const bp = ENTITY_BLUEPRINTS[blip.archetype];
  blip.age += dt;
  if (blip.pingBoostTimer > 0) blip.pingBoostTimer = Math.max(0, blip.pingBoostTimer - dt);
  if (blip.hitFlashTimer > 0) blip.hitFlashTimer = Math.max(0, blip.hitFlashTimer - dt);
  if (blip.stunTimer && blip.stunTimer > 0) blip.stunTimer = Math.max(0, blip.stunTimer - dt);
  if (blip.slowTimer && blip.slowTimer > 0) blip.slowTimer = Math.max(0, blip.slowTimer - dt);

  if (blip.dying) {
    blip.dyingTimer = Math.max(0, blip.dyingTimer - dt);
    return {
      reachedStation: false,
      hullDamage: 0,
      vanishedHarmlessly: blip.dyingTimer <= 0,
      friendlyEscaped: false,
      spareBonus: 0,
      shouldDropMine: false,
      mimicJustExposed: false,
    };
  }

  // Sonar Buoy continuous illumination
  let buoyIlluminated = false;
  if (options.buoys && options.buoys.length > 0) {
    for (const buoy of options.buoys) {
      if (Math.hypot(buoy.x - blip.x, buoy.y - blip.y) <= buoy.revealRadius) {
        buoyIlluminated = true;
        break;
      }
    }
  }

  const brg = cartesianToBearingDeg(blip.x, blip.y);
  const inBlind = !buoyIlluminated && isAngleInBlindSpot(brg, options.blindSpot);
  const decayMult = inBlind ? 2.25 : 1.0;

  if (buoyIlluminated) {
    blip.timeSinceRevealed = 0;
    blip.alpha = 1.0;
  } else {
    blip.timeSinceRevealed += dt * decayMult;
    blip.alpha = computeDecayedAlpha(
      blip.timeSinceRevealed,
      options.decayDurationSec ?? BLIP_DECAY_DURATION
    );
  }

  // Stunned blips pause movement
  if (blip.stunTimer && blip.stunTimer > 0) {
    return {
      reachedStation: false,
      hullDamage: 0,
      vanishedHarmlessly: false,
      friendlyEscaped: false,
      spareBonus: 0,
      shouldDropMine: false,
      mimicJustExposed: false,
    };
  }

  let targetX = 0;
  let targetY = 0;
  let attractedByLure = false;

  if (blip.archetype === 'FRIENDLY') {
    targetX = blip.chordTargetX;
    targetY = blip.chordTargetY;
  } else if ((blip.archetype === 'STALKER' || (blip.archetype === 'MIMIC' && blip.mimicExposed)) && lures.length > 0) {
    let bestDist = Infinity;
    for (const lure of lures) {
      const d = Math.hypot(lure.x - blip.x, lure.y - blip.y);
      if (d <= lure.attractRadius && d < bestDist) {
        bestDist = d;
        targetX = lure.x;
        targetY = lure.y;
        attractedByLure = true;
        if (lure.slowPower > 0) {
          blip.slowTimer = Math.max(blip.slowTimer ?? 0, lure.slowPower);
        }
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
  if (blip.archetype === 'MIMIC' && blip.mimicExposed) {
    speed *= 1.28;
  }
  if (blip.slowTimer && blip.slowTimer > 0) {
    speed *= 0.55;
  }
  if (attractedByLure && dist < 0.06) {
    speed *= 0.7;
  }

  const sway =
    bp.erraticAmp * Math.sin(blip.age * bp.erraticFreq + blip.phaseOffset * Math.PI * 2);

  let shouldDropMine = false;
  if (blip.archetype === 'MINE_LAYER') {
    const r = Math.hypot(blip.x, blip.y);
    const orbitR = 0.62;
    const radialBias = r > orbitR + 0.05 ? 0.65 : r < orbitR - 0.05 ? -0.3 : 0.05;
    const orbitDir = blip.phaseOffset > 0.5 ? 1 : -1;
    blip.vx = (dirX * radialBias + perpX * 0.9 * orbitDir) * speed;
    blip.vy = (dirY * radialBias + perpY * 0.9 * orbitDir) * speed;

    if (typeof blip.mineDropTimer === 'number') {
      blip.mineDropTimer -= dt;
      if (blip.mineDropTimer <= 0) {
        blip.mineDropTimer = 8.0 + Math.random() * 3.0;
        shouldDropMine = true;
      }
    }
  } else if (attractedByLure && dist < 0.06) {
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

  // MIMIC reveals automatically when closing past 0.48 radius
  let mimicJustExposed = false;
  if (blip.archetype === 'MIMIC' && !blip.mimicExposed && rangeFromCenter <= 0.48) {
    blip.mimicExposed = true;
    blip.identified = true;
    blip.alpha = 1.0;
    blip.timeSinceRevealed = 0;
    mimicJustExposed = true;
  }

  if (blip.archetype === 'FRIENDLY') {
    const distToExit = Math.hypot(blip.chordTargetX - blip.x, blip.chordTargetY - blip.y);
    if (distToExit < 0.05 || (blip.age > 3 && rangeFromCenter > 1.07)) {
      return {
        reachedStation: false,
        hullDamage: 0,
        vanishedHarmlessly: false,
        friendlyEscaped: true,
        spareBonus: FRIENDLY_SPARE_BONUS,
        shouldDropMine: false,
        mimicJustExposed: false,
      };
    }
    return {
      reachedStation: false,
      hullDamage: 0,
      vanishedHarmlessly: false,
      friendlyEscaped: false,
      spareBonus: 0,
      shouldDropMine: false,
      mimicJustExposed: false,
    };
  }

  if (blip.archetype === 'DECOY' && rangeFromCenter <= DECOY_VANISH_RADIUS) {
    return {
      reachedStation: false,
      hullDamage: 0,
      vanishedHarmlessly: true,
      friendlyEscaped: false,
      spareBonus: 0,
      shouldDropMine: false,
      mimicJustExposed: false,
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
      shouldDropMine: false,
      mimicJustExposed,
    };
  }

  return {
    reachedStation: false,
    hullDamage: 0,
    vanishedHarmlessly: false,
    friendlyEscaped: false,
    spareBonus: 0,
    shouldDropMine,
    mimicJustExposed,
  };
}

export interface SonarPingResult {
  identifiedIds: number[];
  exposedMimicIds: number[];
  revealedCount: number;
}

export function applySonarPing(
  blips: RadarBlip[],
  pingX: number,
  pingY: number,
  pingRadius = SONAR_PING_RADIUS,
  pingStunSec = 0,
  mimicOneShot = false
): SonarPingResult {
  const identifiedIds: number[] = [];
  const exposedMimicIds: number[] = [];
  let revealedCount = 0;

  for (const blip of blips) {
    if (blip.dying) continue;
    const d = Math.hypot(blip.x - pingX, blip.y - pingY);
    if (d <= pingRadius) {
      blip.alpha = 1.0;
      blip.timeSinceRevealed = 0;
      revealedCount++;

      if (blip.archetype === 'MIMIC' && !blip.mimicExposed) {
        const nextCount = (blip.mimicPingCount ?? 0) + 1;
        blip.mimicPingCount = nextCount;
        if (mimicOneShot || nextCount >= 2) {
          blip.mimicExposed = true;
          blip.identified = true;
          exposedMimicIds.push(blip.id);
          identifiedIds.push(blip.id);
        } else if (!blip.identified) {
          blip.identified = true;
          identifiedIds.push(blip.id);
        }
      } else if (!blip.identified) {
        blip.identified = true;
        identifiedIds.push(blip.id);
      }

      if (blip.archetype === 'STALKER') {
        blip.pingBoostTimer = 2.2;
      }

      if (
        pingStunSec > 0 &&
        (blip.archetype === 'STALKER' ||
          blip.archetype === 'LEVIATHAN' ||
          blip.archetype === 'MINE_LAYER' ||
          (blip.archetype === 'MIMIC' && blip.mimicExposed))
      ) {
        blip.stunTimer = Math.max(blip.stunTimer ?? 0, pingStunSec);
      }
    }
  }

  return { identifiedIds, exposedMimicIds, revealedCount };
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
      if (blip.archetype === 'MIMIC') {
        blip.mimicExposed = true;
      }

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

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-9) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

export function stepRailTorpedo(
  torpedo: RailTorpedo,
  blips: RadarBlip[],
  boss: BossEntity | null,
  dt: number
): {
  outcome: BlastOutcome;
  bossHit: ReturnType<typeof evaluateBossBlastHit> | null;
  expired: boolean;
} {
  torpedo.age += dt;
  const prevX = torpedo.x;
  const prevY = torpedo.y;
  torpedo.trail.push({ x: prevX, y: prevY, alpha: 1 });
  if (torpedo.trail.length > 12) torpedo.trail.shift();

  torpedo.x += torpedo.dirX * torpedo.speed * dt;
  torpedo.y += torpedo.dirY * torpedo.speed * dt;

  let salvageDelta = 0;
  let kills = 0;
  const damagedIds: number[] = [];
  const killedIds: number[] = [];
  const friendlyHitIds: number[] = [];
  const decoyHitIds: number[] = [];

  for (const blip of blips) {
    if (blip.dying || torpedo.hitIds.includes(blip.id)) continue;
    // Smart-fuzed torpedo ignores Friendlies and Decoys
    if (blip.archetype === 'FRIENDLY' || blip.archetype === 'DECOY') continue;
    if (distToSegment(blip.x, blip.y, prevX, prevY, torpedo.x, torpedo.y) <= torpedo.hitRadius) {
      torpedo.hitIds.push(blip.id);
      blip.identified = true;
      blip.alpha = 1.0;
      blip.timeSinceRevealed = 0;
      blip.hitFlashTimer = 0.14;
      if (blip.archetype === 'MIMIC') blip.mimicExposed = true;

      blip.hp -= torpedo.damage;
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

  let bossHit: ReturnType<typeof evaluateBossBlastHit> | null = null;
  if (boss && !boss.dying && !torpedo.hitIds.includes(boss.id)) {
    if (distToSegment(boss.x, boss.y, prevX, prevY, torpedo.x, torpedo.y) <= torpedo.hitRadius + 0.04) {
      torpedo.hitIds.push(boss.id);
      bossHit = evaluateBossBlastHit(boss, boss.x, boss.y, torpedo.hitRadius + 0.04, torpedo.damage);
    }
  }

  const expired = Math.hypot(torpedo.x, torpedo.y) > 1.08 || torpedo.age > 3.0;
  return {
    outcome: { salvageDelta, kills, damagedIds, killedIds, friendlyHitIds, decoyHitIds },
    bossHit,
    expired,
  };
}

export function evaluateEmpShockwave(
  blips: RadarBlip[],
  boss: BossEntity | null,
  radius: number,
  damage: number,
  stunSec: number
): {
  killedIds: number[];
  stunnedIds: number[];
  salvageDelta: number;
  bossShieldBroken: boolean;
} {
  const killedIds: number[] = [];
  const stunnedIds: number[] = [];
  let salvageDelta = 0;

  for (const blip of blips) {
    if (blip.dying) continue;
    if (blip.archetype === 'FRIENDLY' || blip.archetype === 'DECOY') continue;
    const dist = Math.hypot(blip.x, blip.y);
    if (dist <= radius) {
      blip.identified = true;
      blip.alpha = 1.0;
      blip.timeSinceRevealed = 0;
      blip.hitFlashTimer = 0.16;
      if (blip.archetype === 'MIMIC') blip.mimicExposed = true;

      // Knock back slightly
      if (dist > 0.01) {
        const push = Math.min(0.95, dist + 0.12) / dist;
        blip.x *= push;
        blip.y *= push;
      }

      blip.stunTimer = Math.max(blip.stunTimer ?? 0, stunSec);
      stunnedIds.push(blip.id);

      blip.hp -= damage;
      if (blip.hp <= 0) {
        blip.hp = 0;
        blip.dying = true;
        blip.dyingTimer = 0.35;
        killedIds.push(blip.id);
        salvageDelta += ENTITY_BLUEPRINTS[blip.archetype].salvageReward;
      }
    }
  }

  let bossShieldBroken = false;
  if (boss && !boss.dying && Math.hypot(boss.x, boss.y) <= radius + 0.05) {
    boss.alpha = 1.0;
    boss.timeSinceRevealed = 0;
    boss.stunTimer = Math.max(boss.stunTimer, stunSec);
    if (boss.shielded) {
      boss.shielded = false;
      boss.shieldTimer = 0;
      bossShieldBroken = true;
    }
  }

  return { killedIds, stunnedIds, salvageDelta, bossShieldBroken };
}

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
  boss.alpha = Math.max(0.16, computeDecayedAlpha(boss.timeSinceRevealed));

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

  const distToCenter = Math.hypot(boss.x, boss.y);
  const toCenterX = distToCenter > 0.001 ? -boss.x / distToCenter : 0;
  const toCenterY = distToCenter > 0.001 ? -boss.y / distToCenter : 0;
  const tangentX = -toCenterY * boss.orbitDirection;
  const tangentY = toCenterX * boss.orbitDirection;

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

  if (
    triggeredAction === 'RADIAL_CHARGE' ||
    (boss.bossId === 'APEX_DREDGER' && boss.phase === 3 && boss.pendingAction === 'RADIAL_CHARGE')
  ) {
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
