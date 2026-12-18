import { DurableObject } from 'cloudflare:workers';

/**
 * Cloudflare port of the `server.ts` Wi-Fi Raid hub.
 *
 * The static game lives on Cloudflare Pages (`zero-signal.pages.dev`), which
 * cannot run a long-lived Node/WebSocket server. This Worker + single
 * Durable Object "RaidHub" replaces `server.ts` in production while keeping
 * the exact same wire protocol (`/ws`, welcome/peers/raid messages) so the
 * existing `RaidClient` works unchanged. Locally, `npm run dev` still runs
 * the original Node server.
 *
 * The hub is the lobby coordination atom: peer visibility is "same Wi-Fi
 * network OR same sector frequency", which is inherently a shared lobby, so
 * one hub instance (`getByName('global')`) is the correct model here.
 */

export interface Env {
  RAID_HUB: DurableObjectNamespace<RaidHub>;
}

type AbilityMode = 'PING' | 'INTERCEPTOR' | 'LURE' | 'BUOY' | 'TORPEDO';
type SpecialAbilityId = 'EMP_BURST' | 'OVERCLOCK' | 'NANITE_SEAL';
type PeerStatus = 'IDLE' | 'IN_WATCH' | 'RAIDING' | 'UNDER_ATTACK';

interface UpgradeLevels {
  sweep_motor: number;
  radar_clarity: number;
  reactor_caps: number;
  hull_reinforcement: number;
  base_turret: number;
  base_shield: number;
  ping_range: number;
  ping_power: number;
  interceptor_damage: number;
  interceptor_radius: number;
  interceptor_thrusters: number;
  lure_potency: number;
  buoy_array: number;
  torpedo_launcher: number;
  emp_burst: number;
  overclock_surge: number;
  nanite_seal: number;
}

interface ServerStationStats {
  maxEnergy: number;
  energyRegen: number;
  pingRadius: number;
  droneSpeed: number;
  blastRadius: number;
  interceptorDamage: number;
  torpedoSpeed: number;
  torpedoDamage: number;
  maxHull: number;
  maxShield: number;
  shieldRegen: number;
  turretTier: number;
  turretRange: number;
  turretDamage: number;
  turretInterval: number;
  empRadius: number;
  empDamage: number;
  overclockDuration: number;
  naniteHeal: number;
  lureRadius: number;
  lurePotency: number;
}

interface ConnectedStation {
  stationId: string;
  ws: WebSocket;
  wifiNetworkId: string;
  sectorFreq: string;
  callsign: string;
  upgrades: UpgradeLevels;
  unlockedTools: AbilityMode[];
  unlockedSpecials: SpecialAbilityId[];
  salvageCredits: number;
  status: PeerStatus;
  activeRaidId: string | null;
  lastSeenAt: number;
  msgWindowStart: number;
  msgCount: number;
  pgUserId: string | null;
  pgDisplayName: string | null;
  pgAvatarUrl: string | null;
}

type StationRecord = Omit<ConnectedStation, 'ws'>;

interface RaidProjectile {
  id: number;
  owner: 'ATTACKER' | 'DEFENDER';
  kind: 'TORPEDO' | 'INTERCEPTOR' | 'TURRET_BOLT';
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  damage: number;
  blastRadius: number;
  age: number;
}

interface RaidDrone {
  id: number;
  owner: 'ATTACKER' | 'DEFENDER';
  kind: 'RAID_STALKER' | 'SONAR_BUOY';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  ttl: number;
  damage: number;
}

interface RaidWavePing {
  id: number;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

interface RaidSession {
  raidId: string;
  attackerId: string;
  defenderId: string;
  attackerCallsign: string;
  defenderCallsign: string;
  attackerStats: ServerStationStats;
  defenderStats: ServerStationStats;
  attackerTools: AbilityMode[];
  defenderTools: AbilityMode[];
  attackerSpecials: SpecialAbilityId[];
  defenderSpecials: SpecialAbilityId[];
  timeRemaining: number;
  nextEntityId: number;
  attackerMove: { dx: number; dy: number };
  attackerSub: {
    x: number;
    y: number;
    headingDeg: number;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    energy: number;
    maxEnergy: number;
    revealedTimer: number;
    overclockTimer: number;
    cooldowns: Record<string, number>;
  };
  defenderBase: {
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    energy: number;
    maxEnergy: number;
    turretTier: number;
    turretRange: number;
    turretCooldown: number;
    shieldBrokenTimer: number;
    overclockTimer: number;
    cooldowns: Record<string, number>;
  };
  projectiles: RaidProjectile[];
  drones: RaidDrone[];
  pings: RaidWavePing[];
  lureFields: Array<{ id: number; x: number; y: number; ttl: number; radius: number }>;
  events: string[];
}

function clampTier(val: unknown): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : 0;
  return Math.max(0, Math.min(4, Math.floor(n)));
}

function sanitizeUpgrades(raw: unknown): UpgradeLevels {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    sweep_motor: clampTier(obj.sweep_motor),
    radar_clarity: clampTier(obj.radar_clarity),
    reactor_caps: clampTier(obj.reactor_caps),
    hull_reinforcement: clampTier(obj.hull_reinforcement),
    base_turret: clampTier(obj.base_turret),
    base_shield: clampTier(obj.base_shield),
    ping_range: clampTier(obj.ping_range),
    ping_power: clampTier(obj.ping_power),
    interceptor_damage: clampTier(obj.interceptor_damage),
    interceptor_radius: clampTier(obj.interceptor_radius),
    interceptor_thrusters: clampTier(obj.interceptor_thrusters),
    lure_potency: clampTier(obj.lure_potency),
    buoy_array: clampTier(obj.buoy_array),
    torpedo_launcher: clampTier(obj.torpedo_launcher),
    emp_burst: clampTier(obj.emp_burst),
    overclock_surge: clampTier(obj.overclock_surge),
    nanite_seal: clampTier(obj.nanite_seal),
  };
}

function computeStats(u: UpgradeLevels): ServerStationStats {
  const legacyThrusterBonus = u.interceptor_thrusters >= 2 && u.interceptor_damage === 0 ? 1 : 0;
  return {
    maxEnergy: 100 + 25 * u.reactor_caps,
    energyRegen: 6 + 1.5 * u.reactor_caps,
    pingRadius: 0.32 * (1 + 0.16 * u.ping_range),
    droneSpeed: 0.72 * (1 + 0.22 * u.interceptor_thrusters),
    blastRadius: 0.088 * (1 + 0.15 * u.interceptor_thrusters + 0.16 * u.interceptor_radius),
    interceptorDamage: (1 + u.interceptor_damage + legacyThrusterBonus) * 14,
    torpedoSpeed: 1.45 * (1 + 0.18 * u.torpedo_launcher),
    torpedoDamage: (2 + u.torpedo_launcher) * 13,
    maxHull: 100 + 20 * u.hull_reinforcement,
    maxShield: 25 * u.base_shield,
    shieldRegen: u.base_shield > 0 ? 1.5 + 0.8 * u.base_shield : 0,
    turretTier: u.base_turret,
    turretRange: u.base_turret > 0 ? 0.2 + 0.045 * u.base_turret : 0,
    turretDamage: u.base_turret >= 3 ? 11 : u.base_turret > 0 ? 7 : 0,
    turretInterval: u.base_turret > 0 ? Math.max(1.1, 3.2 - 0.45 * u.base_turret) : 99,
    empRadius: 0.42 + 0.06 * u.emp_burst,
    empDamage: (1 + Math.floor(u.emp_burst / 2)) * 12,
    overclockDuration: 6 + 1.5 * u.overclock_surge,
    naniteHeal: 26 + 8 * u.nanite_seal,
    lureRadius: 0.25 * (1 + 0.14 * u.lure_potency),
    lurePotency: u.lure_potency,
  };
}

function computePowerRating(
  u: UpgradeLevels,
  tools: AbilityMode[],
  specials: SpecialAbilityId[]
): number {
  const tierSum = Object.values(u).reduce((a, b) => a + b, 0);
  return 100 + tierSum * 25 + Math.max(0, tools.length - 3) * 40 + specials.length * 45;
}

function sanitizeCallsign(raw: unknown): string {
  if (typeof raw !== 'string') return 'ABYSS-09';
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9\- ]/g, '')
    .trim()
    .slice(0, 16);
  return cleaned || 'ABYSS-09';
}

function sanitizeFreq(raw: unknown): string {
  if (typeof raw !== 'string') return 'AUTO';
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9\-]/g, '')
    .trim()
    .slice(0, 14);
  return cleaned || 'AUTO';
}

function sanitizeTools(raw: unknown): AbilityMode[] {
  const allowed: AbilityMode[] = ['PING', 'INTERCEPTOR', 'LURE', 'BUOY', 'TORPEDO'];
  if (!Array.isArray(raw)) return ['PING', 'INTERCEPTOR', 'LURE'];
  const set = new Set<AbilityMode>(['PING', 'INTERCEPTOR', 'LURE']);
  for (const item of raw) {
    if (typeof item === 'string' && allowed.includes(item as AbilityMode)) {
      set.add(item as AbilityMode);
    }
  }
  return Array.from(set);
}

function sanitizeSpecials(raw: unknown): SpecialAbilityId[] {
  const allowed: SpecialAbilityId[] = ['EMP_BURST', 'OVERCLOCK', 'NANITE_SEAL'];
  if (!Array.isArray(raw)) return [];
  const set = new Set<SpecialAbilityId>();
  for (const item of raw) {
    if (typeof item === 'string' && allowed.includes(item as SpecialAbilityId)) {
      set.add(item as SpecialAbilityId);
    }
  }
  return Array.from(set);
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const TICK_DT = 0.05;

export class RaidHub extends DurableObject<Env> {
  private stations = new Map<string, ConnectedStation>();
  private raids = new Map<string, RaidSession>();
  private wsToStationId = new Map<WebSocket, string>();
  private networkSalt = '';
  private tickTimer: ReturnType<typeof setInterval> | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      try {
        const saved = await ctx.storage.get<string>('networkSalt');
        if (saved) {
          this.networkSalt = saved;
        } else {
          this.networkSalt = randomHex(32);
          await ctx.storage.put('networkSalt', this.networkSalt);
        }
      } catch {
        this.networkSalt = randomHex(32);
      }
      // Restore stations attached to hibernated WebSockets.
      for (const ws of ctx.getWebSockets()) {
        const attachment = ws.deserializeAttachment() as StationRecord | null;
        if (!attachment || !attachment.stationId) continue;
        const station: ConnectedStation = { ...attachment, ws };
        // Raids are in-memory only (the tick interval prevents hibernation
        // while a raid is live), so a restored raid reference is stale.
        if (station.activeRaidId) {
          station.activeRaidId = null;
          if (station.status === 'RAIDING' || station.status === 'UNDER_ATTACK') {
            station.status = 'IDLE';
          }
        }
        this.stations.set(station.stationId, station);
        this.wsToStationId.set(ws, station.stationId);
      }
    });
  }

  private persist(station: ConnectedStation): void {
    try {
      const { ws: _ws, ...record } = station;
      station.ws.serializeAttachment(record satisfies StationRecord);
    } catch {
      // Attachment is best-effort (e.g. socket already closing).
    }
  }

  private async hashWifiNetwork(ip: string): Promise<string> {
    const data = new TextEncoder().encode(`${this.networkSalt}:${ip}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `LAN-${hex.slice(0, 6).toUpperCase()}`;
  }

  private sendJson(ws: WebSocket, payload: unknown): void {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Socket closing; close handler will clean up.
    }
  }

  private broadcastPeersFor(target: ConnectedStation): void {
    const peers = [];
    for (const [, other] of this.stations) {
      if (other.stationId === target.stationId) continue;
      const sameWifi = other.wifiNetworkId === target.wifiNetworkId;
      const sameFreq =
        target.sectorFreq !== 'AUTO' &&
        other.sectorFreq !== 'AUTO' &&
        target.sectorFreq === other.sectorFreq;
      if (!sameWifi && !sameFreq) continue;

      const stats = computeStats(other.upgrades);
      const activeRaid = other.activeRaidId
        ? this.raids.get(other.activeRaidId)
        : undefined;
      // Stealth: never reveal a raid participant's Planet Games identity to
      // a peer that is a party to their active raid.
      const pgDisplayName =
        activeRaid &&
        (activeRaid.attackerId === target.stationId ||
          activeRaid.defenderId === target.stationId)
          ? null
          : other.pgDisplayName;
      peers.push({
        stationId: other.stationId,
        callsign: other.callsign,
        pgDisplayName,
        powerRating: computePowerRating(
          other.upgrades,
          other.unlockedTools,
          other.unlockedSpecials
        ),
        hull: stats.maxHull,
        maxHull: stats.maxHull,
        shield: stats.maxShield,
        maxShield: stats.maxShield,
        turretTier: stats.turretTier,
        salvageCredits: other.salvageCredits,
        status: other.status,
        sameWifi,
      });
    }

    this.sendJson(target.ws, {
      type: 'peers:update',
      wifiNetworkTag: target.wifiNetworkId,
      sectorFreq: target.sectorFreq,
      peers,
    });
  }

  private broadcastAllRelevantPeers(): void {
    for (const [, st] of this.stations) {
      this.broadcastPeersFor(st);
    }
  }

  private buildRaidSnapshot(raid: RaidSession, role: 'ATTACKER' | 'DEFENDER') {
    return {
      raidId: raid.raidId,
      role,
      timeRemaining: Math.max(0, Math.ceil(raid.timeRemaining)),
      attackerId: raid.attackerId,
      // Stealth raid: the defender only ever sees the generic "PLAYER"
      // contact, never the attacker's real callsign.
      attackerCallsign: role === 'DEFENDER' ? 'PLAYER' : raid.attackerCallsign,
      defenderId: raid.defenderId,
      defenderCallsign: raid.defenderCallsign,
      attackerSub: {
        x: raid.attackerSub.x,
        y: raid.attackerSub.y,
        headingDeg: raid.attackerSub.headingDeg,
        hp: raid.attackerSub.hp,
        maxHp: raid.attackerSub.maxHp,
        shield: raid.attackerSub.shield,
        maxShield: raid.attackerSub.maxShield,
        energy: raid.attackerSub.energy,
        maxEnergy: raid.attackerSub.maxEnergy,
        revealedTimer: raid.attackerSub.revealedTimer,
        overclockTimer: raid.attackerSub.overclockTimer,
        cooldowns: { ...raid.attackerSub.cooldowns },
      },
      defenderBase: {
        hp: raid.defenderBase.hp,
        maxHp: raid.defenderBase.maxHp,
        shield: raid.defenderBase.shield,
        maxShield: raid.defenderBase.maxShield,
        energy: raid.defenderBase.energy,
        maxEnergy: raid.defenderBase.maxEnergy,
        turretTier: raid.defenderBase.turretTier,
        turretRange: raid.defenderBase.turretRange,
        shieldBrokenTimer: raid.defenderBase.shieldBrokenTimer,
        overclockTimer: raid.defenderBase.overclockTimer,
        cooldowns: { ...raid.defenderBase.cooldowns },
      },
      projectiles: raid.projectiles,
      drones: raid.drones,
      pings: raid.pings,
      events: raid.events.slice(0, 6).map((e) =>
        role === 'DEFENDER'
          ? e.split(raid.attackerCallsign).join('PLAYER').split(raid.defenderCallsign).join('YOU')
          : e
      ),
    };
  }

  private endRaid(
    raid: RaidSession,
    winnerRole: 'ATTACKER' | 'DEFENDER',
    reason: string
  ): void {
    this.raids.delete(raid.raidId);
    const attacker = this.stations.get(raid.attackerId);
    const defender = this.stations.get(raid.defenderId);

    const attackerReward =
      winnerRole === 'ATTACKER'
        ? 120 + Math.min(80, Math.round((defender?.salvageCredits ?? 0) * 0.15))
        : 20;
    const defenderDelta =
      winnerRole === 'DEFENDER'
        ? 110
        : -Math.min(50, Math.round((defender?.salvageCredits ?? 0) * 0.15));

    if (attacker) {
      attacker.activeRaidId = null;
      attacker.status = 'IDLE';
      this.persist(attacker);
      this.sendJson(attacker.ws, {
        type: 'raid:ended',
        report: {
          raidId: raid.raidId,
          winnerRole,
          youWon: winnerRole === 'ATTACKER',
          salvageDelta: attackerReward,
          opponentCallsign: raid.defenderCallsign,
          reason,
        },
      });
    }

    if (defender) {
      defender.activeRaidId = null;
      defender.status = 'IDLE';
      this.persist(defender);
      this.sendJson(defender.ws, {
        type: 'raid:ended',
        report: {
          raidId: raid.raidId,
          winnerRole,
          youWon: winnerRole === 'DEFENDER',
          salvageDelta: defenderDelta,
          // Stealth raid: victim is never told who attacked them.
          opponentCallsign: 'PLAYER',
          reason,
        },
      });
    }

    this.broadcastAllRelevantPeers();
  }

  private applyDamageToBase(raid: RaidSession, rawDmg: number): void {
    let rem = rawDmg;
    if (raid.defenderBase.shieldBrokenTimer <= 0 && raid.defenderBase.shield > 0) {
      const absorbed = Math.min(raid.defenderBase.shield, rem);
      raid.defenderBase.shield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      raid.defenderBase.hp = Math.max(0, raid.defenderBase.hp - rem);
    }
  }

  private applyDamageToAttacker(raid: RaidSession, rawDmg: number): void {
    let rem = rawDmg;
    if (raid.attackerSub.shield > 0) {
      const absorbed = Math.min(raid.attackerSub.shield, rem);
      raid.attackerSub.shield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      raid.attackerSub.hp = Math.max(0, raid.attackerSub.hp - rem);
    }
  }

  private pushRaidEvent(raid: RaidSession, text: string): void {
    raid.events.unshift(text);
    if (raid.events.length > 10) raid.events.length = 10;
  }

  private ensureTicking(): void {
    if (this.tickTimer !== null) return;
    this.tickTimer = setInterval(() => this.tick(), 50);
  }

  private stopTickingIfIdle(): void {
    if (this.raids.size === 0 && this.tickTimer !== null) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  // 20Hz authoritative raid simulation loop (same as server.ts).
  private tick(): void {
    for (const [, raid] of this.raids) {
      raid.timeRemaining -= TICK_DT;

      const attRegenMult = raid.attackerSub.overclockTimer > 0 ? 2 : 1;
      const defRegenMult = raid.defenderBase.overclockTimer > 0 ? 2 : 1;
      raid.attackerSub.energy = Math.min(
        raid.attackerSub.maxEnergy,
        raid.attackerSub.energy + raid.attackerStats.energyRegen * attRegenMult * TICK_DT
      );
      raid.defenderBase.energy = Math.min(
        raid.defenderBase.maxEnergy,
        raid.defenderBase.energy + raid.defenderStats.energyRegen * defRegenMult * TICK_DT
      );

      if (raid.attackerSub.shield < raid.attackerSub.maxShield) {
        raid.attackerSub.shield = Math.min(
          raid.attackerSub.maxShield,
          raid.attackerSub.shield + raid.attackerStats.shieldRegen * 0.45 * TICK_DT
        );
      }
      if (raid.defenderBase.shieldBrokenTimer > 0) {
        raid.defenderBase.shieldBrokenTimer = Math.max(
          0,
          raid.defenderBase.shieldBrokenTimer - TICK_DT
        );
      } else if (raid.defenderBase.shield < raid.defenderBase.maxShield) {
        raid.defenderBase.shield = Math.min(
          raid.defenderBase.maxShield,
          raid.defenderBase.shield + raid.defenderStats.shieldRegen * 0.65 * TICK_DT
        );
      }

      raid.attackerSub.revealedTimer = Math.max(0, raid.attackerSub.revealedTimer - TICK_DT);
      raid.attackerSub.overclockTimer = Math.max(0, raid.attackerSub.overclockTimer - TICK_DT);
      raid.defenderBase.overclockTimer = Math.max(0, raid.defenderBase.overclockTimer - TICK_DT);

      for (const k of Object.keys(raid.attackerSub.cooldowns)) {
        raid.attackerSub.cooldowns[k] = Math.max(
          0,
          raid.attackerSub.cooldowns[k] - TICK_DT * attRegenMult
        );
      }
      for (const k of Object.keys(raid.defenderBase.cooldowns)) {
        raid.defenderBase.cooldowns[k] = Math.max(
          0,
          raid.defenderBase.cooldowns[k] - TICK_DT * defRegenMult
        );
      }

      const mx = raid.attackerMove.dx;
      const my = raid.attackerMove.dy;
      const mLen = Math.hypot(mx, my);
      if (mLen > 0.01) {
        const subSpeed = 0.28 * (raid.attackerSub.overclockTimer > 0 ? 1.35 : 1);
        const nx = raid.attackerSub.x + (mx / mLen) * subSpeed * TICK_DT;
        const ny = raid.attackerSub.y + (my / mLen) * subSpeed * TICK_DT;
        const r = Math.hypot(nx, ny);
        if (r > 0.14 && r < 0.94) {
          raid.attackerSub.x = nx;
          raid.attackerSub.y = ny;
        } else if (r >= 0.94) {
          raid.attackerSub.x = (nx / r) * 0.93;
          raid.attackerSub.y = (ny / r) * 0.93;
        }
        raid.attackerSub.headingDeg =
          ((Math.atan2(mx, -my) * 180) / Math.PI + 360) % 360;
      }

      for (let i = raid.pings.length - 1; i >= 0; i--) {
        const p = raid.pings[i];
        p.radius += TICK_DT * 0.72;
        p.alpha = Math.max(0, 1 - p.radius / p.maxRadius);
        if (p.radius >= p.maxRadius) raid.pings.splice(i, 1);
      }

      for (let i = raid.lureFields.length - 1; i >= 0; i--) {
        raid.lureFields[i].ttl -= TICK_DT;
        if (raid.lureFields[i].ttl <= 0) {
          raid.lureFields.splice(i, 1);
        }
      }

      for (let i = raid.drones.length - 1; i >= 0; i--) {
        const d = raid.drones[i];
        d.ttl -= TICK_DT;
        if (d.ttl <= 0) {
          raid.drones.splice(i, 1);
          continue;
        }
        if (d.kind === 'SONAR_BUOY') {
          if (Math.hypot(raid.attackerSub.x - d.x, raid.attackerSub.y - d.y) <= 0.24) {
            raid.attackerSub.revealedTimer = Math.max(raid.attackerSub.revealedTimer, 1.0);
          }
        } else if (d.kind === 'RAID_STALKER') {
          let activeLure: { x: number; y: number } | null = null;
          for (const lf of raid.lureFields) {
            if (Math.hypot(lf.x - d.x, lf.y - d.y) <= lf.radius) {
              activeLure = lf;
              break;
            }
          }
          if (activeLure) {
            const ldx = activeLure.x - d.x;
            const ldy = activeLure.y - d.y;
            const ldist = Math.max(0.01, Math.hypot(ldx, ldy));
            d.x += (ldx / ldist) * 0.08 * TICK_DT;
            d.y += (ldy / ldist) * 0.08 * TICK_DT;
            d.hp -= 3.2 * TICK_DT;
            if (d.hp <= 0) {
              raid.drones.splice(i, 1);
              continue;
            }
          } else {
            const dist = Math.hypot(d.x, d.y);
            if (dist <= 0.08) {
              this.applyDamageToBase(raid, d.damage);
              this.pushRaidEvent(raid, `RAID DRONE STRUCK BASE (-${d.damage})`);
              raid.drones.splice(i, 1);
            } else {
              d.x += (-d.x / dist) * 0.16 * TICK_DT;
              d.y += (-d.y / dist) * 0.16 * TICK_DT;
            }
          }
        }
      }

      if (raid.defenderBase.turretTier > 0) {
        raid.defenderBase.turretCooldown = Math.max(
          0,
          raid.defenderBase.turretCooldown - TICK_DT
        );
        if (raid.defenderBase.turretCooldown <= 0) {
          let target: { x: number; y: number } | null = null;
          for (const d of raid.drones) {
            if (d.owner === 'ATTACKER' && Math.hypot(d.x, d.y) <= raid.defenderBase.turretRange) {
              target = { x: d.x, y: d.y };
              break;
            }
          }
          if (
            !target &&
            Math.hypot(raid.attackerSub.x, raid.attackerSub.y) <=
              Math.max(0.32, raid.defenderBase.turretRange + 0.14)
          ) {
            target = { x: raid.attackerSub.x, y: raid.attackerSub.y };
          }
          if (target) {
            raid.defenderBase.turretCooldown = raid.defenderStats.turretInterval;
            const len = Math.max(0.01, Math.hypot(target.x, target.y));
            raid.projectiles.push({
              id: raid.nextEntityId++,
              owner: 'DEFENDER',
              kind: 'TURRET_BOLT',
              x: 0,
              y: 0,
              vx: (target.x / len) * 1.15,
              vy: (target.y / len) * 1.15,
              targetX: target.x,
              targetY: target.y,
              damage: raid.defenderStats.turretDamage,
              blastRadius: 0.06,
              age: 0,
            });
          }
        }
      }

      const distToSeg = (
        px: number,
        py: number,
        ax: number,
        ay: number,
        bx: number,
        by: number
      ): number => {
        const abx = bx - ax;
        const aby = by - ay;
        const lenSq = abx * abx + aby * aby;
        if (lenSq <= 1e-9) return Math.hypot(px - ax, py - ay);
        const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
        return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
      };

      for (let i = raid.projectiles.length - 1; i >= 0; i--) {
        const pr = raid.projectiles[i];
        const prevX = pr.x;
        const prevY = pr.y;
        pr.age += TICK_DT;
        pr.x += pr.vx * TICK_DT;
        pr.y += pr.vy * TICK_DT;

        let consumed = false;
        if (pr.kind === 'INTERCEPTOR') {
          if (Math.hypot(pr.targetX - pr.x, pr.targetY - pr.y) <= 0.045 || pr.age > 2.5) {
            consumed = true;
            if (pr.owner === 'ATTACKER') {
              if (Math.hypot(pr.targetX, pr.targetY) <= pr.blastRadius + 0.05) {
                this.applyDamageToBase(raid, pr.damage);
                this.pushRaidEvent(raid, `${raid.attackerCallsign} HIT BASE (-${pr.damage})`);
              }
              for (let di = raid.drones.length - 1; di >= 0; di--) {
                const d = raid.drones[di];
                if (
                  d.owner === 'DEFENDER' &&
                  Math.hypot(d.x - pr.targetX, d.y - pr.targetY) <= pr.blastRadius
                ) {
                  raid.drones.splice(di, 1);
                }
              }
            } else {
              if (
                Math.hypot(raid.attackerSub.x - pr.targetX, raid.attackerSub.y - pr.targetY) <=
                pr.blastRadius + 0.04
              ) {
                this.applyDamageToAttacker(raid, pr.damage);
                raid.attackerSub.revealedTimer = Math.max(raid.attackerSub.revealedTimer, 2.5);
                this.pushRaidEvent(raid, `BASE INTERCEPTOR HIT RAIDER (-${pr.damage})`);
              }
              for (let di = raid.drones.length - 1; di >= 0; di--) {
                const d = raid.drones[di];
                if (
                  d.owner === 'ATTACKER' &&
                  Math.hypot(d.x - pr.targetX, d.y - pr.targetY) <= pr.blastRadius + 0.02
                ) {
                  raid.drones.splice(di, 1);
                }
              }
            }
          }
        } else {
          if (pr.owner === 'ATTACKER') {
            if (distToSeg(0, 0, prevX, prevY, pr.x, pr.y) <= 0.075) {
              this.applyDamageToBase(raid, pr.damage);
              this.pushRaidEvent(raid, `TORPEDO STRUCK BASE (-${pr.damage})`);
              consumed = true;
            }
          } else {
            for (let di = raid.drones.length - 1; di >= 0; di--) {
              const d = raid.drones[di];
              if (
                d.owner === 'ATTACKER' &&
                distToSeg(d.x, d.y, prevX, prevY, pr.x, pr.y) <= 0.055
              ) {
                d.hp -= pr.damage;
                if (d.hp <= 0) raid.drones.splice(di, 1);
                consumed = true;
                break;
              }
            }
            if (
              !consumed &&
              distToSeg(raid.attackerSub.x, raid.attackerSub.y, prevX, prevY, pr.x, pr.y) <= 0.065
            ) {
              this.applyDamageToAttacker(raid, pr.damage);
              raid.attackerSub.revealedTimer = Math.max(raid.attackerSub.revealedTimer, 2.0);
              this.pushRaidEvent(raid, `DEFENSE SHOT HIT RAIDER (-${pr.damage})`);
              consumed = true;
            }
          }
          if (Math.hypot(pr.x, pr.y) > 1.05 || pr.age > 3.0) {
            consumed = true;
          }
        }

        if (consumed) raid.projectiles.splice(i, 1);
      }

      if (raid.defenderBase.hp <= 0) {
        this.endRaid(raid, 'ATTACKER', `${raid.defenderCallsign}'s base hull breached!`);
        continue;
      }
      if (raid.attackerSub.hp <= 0) {
        this.endRaid(raid, 'DEFENDER', `${raid.attackerCallsign}'s raider sub destroyed!`);
        continue;
      }
      if (raid.timeRemaining <= 0) {
        this.endRaid(raid, 'DEFENDER', `${raid.defenderCallsign} held the base until timer expired!`);
        continue;
      }

      const attWs = this.stations.get(raid.attackerId)?.ws;
      const defWs = this.stations.get(raid.defenderId)?.ws;
      if (attWs) this.sendJson(attWs, { type: 'raid:state', state: this.buildRaidSnapshot(raid, 'ATTACKER') });
      if (defWs) this.sendJson(defWs, { type: 'raid:state', state: this.buildRaidSnapshot(raid, 'DEFENDER') });
    }
    this.stopTickingIfIdle();
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected Upgrade: websocket', { status: 426 });
    }

    const clientIp = request.headers.get('cf-connecting-ip') || '127.0.0.1';
    const wifiNetworkId = await this.hashWifiNetwork(clientIp);
    const stationId = `st_${randomHex(6)}`;

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server, [stationId]);

    const station: ConnectedStation = {
      stationId,
      ws: server,
      wifiNetworkId,
      sectorFreq: 'AUTO',
      callsign: `ABYSS-${stationId.slice(-4).toUpperCase()}`,
      upgrades: sanitizeUpgrades({}),
      unlockedTools: ['PING', 'INTERCEPTOR', 'LURE'],
      unlockedSpecials: [],
      salvageCredits: 0,
      status: 'IDLE',
      activeRaidId: null,
      lastSeenAt: Date.now(),
      msgWindowStart: Date.now(),
      msgCount: 0,
      pgUserId: null,
      pgDisplayName: null,
      pgAvatarUrl: null,
    };
    this.stations.set(stationId, station);
    this.wsToStationId.set(server, stationId);
    this.persist(station);

    this.sendJson(server, {
      type: 'welcome',
      stationId,
      wifiNetworkTag: wifiNetworkId,
      sectorFreq: station.sectorFreq,
    });
    this.broadcastAllRelevantPeers();

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const stationId = this.wsToStationId.get(ws);
    if (!stationId) return;
    const station = this.stations.get(stationId);
    if (!station) return;

    const now = Date.now();
    if (now - station.msgWindowStart >= 1000) {
      station.msgWindowStart = now;
      station.msgCount = 0;
    }
    station.msgCount += 1;
    if (station.msgCount > 60) {
      return;
    }

    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message));
    } catch {
      return;
    }
    station.lastSeenAt = now;
    const type = msg.type;

    if (type === 'station:sync') {
      station.callsign = sanitizeCallsign(msg.callsign);
      station.sectorFreq = sanitizeFreq(msg.sectorFreq);
      station.upgrades = sanitizeUpgrades(msg.upgrades);
      station.unlockedTools = sanitizeTools(msg.unlockedTools);
      station.unlockedSpecials = sanitizeSpecials(msg.unlockedSpecials);
      station.salvageCredits = Math.max(0, Math.round(Number(msg.salvageCredits) || 0));
      station.pgUserId =
        typeof msg.pgUserId === 'string' ? msg.pgUserId : station.pgUserId ?? null;
      station.pgDisplayName =
        typeof msg.pgDisplayName === 'string' ? msg.pgDisplayName : station.pgDisplayName ?? null;
      station.pgAvatarUrl =
        typeof msg.pgAvatarUrl === 'string' ? msg.pgAvatarUrl : station.pgAvatarUrl ?? null;
      if (!station.activeRaidId) {
        station.status = msg.inWatch ? 'IN_WATCH' : 'IDLE';
      }
      this.persist(station);
      this.broadcastAllRelevantPeers();
      return;
    }

    if (type === 'raid:launch') {
      const targetId = typeof msg.targetStationId === 'string' ? msg.targetStationId : '';
      const target = this.stations.get(targetId);
      if (
        !target ||
        target.stationId === station.stationId ||
        station.activeRaidId ||
        target.activeRaidId
      ) {
        this.sendJson(ws, {
          type: 'raid:error',
          message: 'Target station is unavailable or already engaged in a raid.',
        });
        return;
      }

      const sameWifi = target.wifiNetworkId === station.wifiNetworkId;
      const sameFreq =
        station.sectorFreq !== 'AUTO' &&
        target.sectorFreq !== 'AUTO' &&
        station.sectorFreq === target.sectorFreq;
      if (!sameWifi && !sameFreq) {
        this.sendJson(ws, {
          type: 'raid:error',
          message: 'Target station is not on your Wi-Fi or Sector Frequency.',
        });
        return;
      }

      const raidId = `raid_${randomHex(5)}`;
      const attStats = computeStats(station.upgrades);
      const defStats = computeStats(target.upgrades);

      const raid: RaidSession = {
        raidId,
        attackerId: station.stationId,
        defenderId: target.stationId,
        attackerCallsign: station.callsign,
        defenderCallsign: target.callsign,
        attackerStats: attStats,
        defenderStats: defStats,
        attackerTools: [...station.unlockedTools],
        defenderTools: [...target.unlockedTools],
        attackerSpecials: [...station.unlockedSpecials],
        defenderSpecials: [...target.unlockedSpecials],
        timeRemaining: 90,
        nextEntityId: 1,
        attackerMove: { dx: 0, dy: 0 },
        attackerSub: {
          x: 0,
          y: -0.84,
          headingDeg: 180,
          hp: attStats.maxHull,
          maxHp: attStats.maxHull,
          shield: attStats.maxShield,
          maxShield: attStats.maxShield,
          energy: attStats.maxEnergy,
          maxEnergy: attStats.maxEnergy,
          revealedTimer: 2.0,
          overclockTimer: 0,
          cooldowns: { PING: 0, INTERCEPTOR: 0, LURE: 0, BUOY: 0, TORPEDO: 0, EMP_BURST: 0, OVERCLOCK: 0, NANITE_SEAL: 0 },
        },
        defenderBase: {
          hp: defStats.maxHull,
          maxHp: defStats.maxHull,
          shield: defStats.maxShield,
          maxShield: defStats.maxShield,
          energy: defStats.maxEnergy,
          maxEnergy: defStats.maxEnergy,
          turretTier: defStats.turretTier,
          turretRange: defStats.turretRange,
          turretCooldown: 1.0,
          shieldBrokenTimer: 0,
          overclockTimer: 0,
          cooldowns: { PING: 0, INTERCEPTOR: 0, LURE: 0, BUOY: 0, TORPEDO: 0, EMP_BURST: 0, OVERCLOCK: 0, NANITE_SEAL: 0 },
        },
        projectiles: [],
        drones: [],
        pings: [],
        lureFields: [],
        events: [],
      };

      this.raids.set(raidId, raid);
      station.activeRaidId = raidId;
      target.activeRaidId = raidId;
      station.status = 'RAIDING';
      target.status = 'UNDER_ATTACK';
      this.persist(station);
      this.persist(target);
      this.ensureTicking();

      this.sendJson(station.ws, {
        type: 'raid:started',
        state: this.buildRaidSnapshot(raid, 'ATTACKER'),
      });
      // Stealth raid: the defender is silently put on defense duty —
      // no incoming alert, no alarm, no accept step, no attacker identity.
      this.sendJson(target.ws, {
        type: 'raid:started',
        state: this.buildRaidSnapshot(raid, 'DEFENDER'),
      });
      this.broadcastAllRelevantPeers();
      return;
    }

    if (type === 'raid:accept') {
      if (!station.activeRaidId) return;
      const raid = this.raids.get(station.activeRaidId);
      if (!raid || raid.defenderId !== station.stationId) return;
      // Legacy accept (pre-stealth clients): defender is auto-manned at
      // launch now, so just resend state without any event/notification.
      this.sendJson(ws, { type: 'raid:state', state: this.buildRaidSnapshot(raid, 'DEFENDER') });
      return;
    }

    if (type === 'raid:retreat') {
      if (!station.activeRaidId) return;
      const raid = this.raids.get(station.activeRaidId);
      if (!raid) return;
      const isAttacker = raid.attackerId === station.stationId;
      this.endRaid(
        raid,
        isAttacker ? 'DEFENDER' : 'ATTACKER',
        `${station.callsign} withdrew from engagement.`
      );
      this.stopTickingIfIdle();
      return;
    }

    if (type === 'raid:move') {
      if (!station.activeRaidId) return;
      const raid = this.raids.get(station.activeRaidId);
      if (!raid || raid.attackerId !== station.stationId) return;
      const rawDx = Number(msg.dx);
      const rawDy = Number(msg.dy);
      const dx = Number.isFinite(rawDx) ? rawDx : 0;
      const dy = Number.isFinite(rawDy) ? rawDy : 0;
      raid.attackerMove = {
        dx: Math.max(-1, Math.min(1, dx)),
        dy: Math.max(-1, Math.min(1, dy)),
      };
      return;
    }

    if (type === 'raid:action') {
      if (!station.activeRaidId) return;
      const raid = this.raids.get(station.activeRaidId);
      if (!raid) return;
      const isAttacker = raid.attackerId === station.stationId;
      const actor = isAttacker ? raid.attackerSub : raid.defenderBase;
      const stats = isAttacker ? raid.attackerStats : raid.defenderStats;
      const tools = isAttacker ? raid.attackerTools : raid.defenderTools;
      const specials = isAttacker ? raid.attackerSpecials : raid.defenderSpecials;

      const kind = typeof msg.kind === 'string' ? msg.kind : '';
      const rawX = Number(msg.x);
      const rawY = Number(msg.y);
      const tx = Math.max(-0.98, Math.min(0.98, Number.isFinite(rawX) ? rawX : 0));
      const ty = Math.max(-0.98, Math.min(0.98, Number.isFinite(rawY) ? rawY : 0));
      const originX = isAttacker ? raid.attackerSub.x : 0;
      const originY = isAttacker ? raid.attackerSub.y : 0;

      if (kind === 'PING') {
        if (actor.cooldowns.PING > 0 || actor.energy < 20) return;
        actor.energy -= 20;
        actor.cooldowns.PING = 1.5;
        raid.pings.push({
          id: raid.nextEntityId++,
          x: tx,
          y: ty,
          radius: 0.02,
          maxRadius: stats.pingRadius,
          color: '#00e5ff',
          alpha: 1,
        });
        if (isAttacker) {
          if (Math.hypot(tx, ty) <= stats.pingRadius + 0.05) {
            raid.defenderBase.shieldBrokenTimer = 4.5;
            raid.defenderBase.shield = 0;
            this.pushRaidEvent(raid, 'RAIDER PING SHATTERED BASE SHIELD!');
          }
        } else {
          if (Math.hypot(raid.attackerSub.x - tx, raid.attackerSub.y - ty) <= stats.pingRadius + 0.04) {
            raid.attackerSub.revealedTimer = 5.0;
            raid.attackerSub.shield = Math.max(0, raid.attackerSub.shield - 15);
            this.pushRaidEvent(raid, 'DEFENDER PING LOCKED ONTO RAIDER!');
          }
        }
      } else if (kind === 'INTERCEPTOR') {
        if (actor.cooldowns.INTERCEPTOR > 0 || actor.energy < 35) return;
        actor.energy -= 35;
        actor.cooldowns.INTERCEPTOR = 3.0;
        const dx = tx - originX;
        const dy = ty - originY;
        const dist = Math.max(0.01, Math.hypot(dx, dy));
        raid.projectiles.push({
          id: raid.nextEntityId++,
          owner: isAttacker ? 'ATTACKER' : 'DEFENDER',
          kind: 'INTERCEPTOR',
          x: originX,
          y: originY,
          vx: (dx / dist) * stats.droneSpeed,
          vy: (dy / dist) * stats.droneSpeed,
          targetX: tx,
          targetY: ty,
          damage: stats.interceptorDamage,
          blastRadius: stats.blastRadius,
          age: 0,
        });
      } else if (kind === 'TORPEDO' && tools.includes('TORPEDO')) {
        if (actor.cooldowns.TORPEDO > 0 || actor.energy < 42) return;
        actor.energy -= 42;
        actor.cooldowns.TORPEDO = 4.5;
        const dx = tx - originX;
        const dy = ty - originY;
        const dist = Math.max(0.01, Math.hypot(dx, dy));
        raid.projectiles.push({
          id: raid.nextEntityId++,
          owner: isAttacker ? 'ATTACKER' : 'DEFENDER',
          kind: 'TORPEDO',
          x: originX,
          y: originY,
          vx: (dx / dist) * stats.torpedoSpeed,
          vy: (dy / dist) * stats.torpedoSpeed,
          targetX: tx,
          targetY: ty,
          damage: stats.torpedoDamage,
          blastRadius: 0.06,
          age: 0,
        });
      } else if (kind === 'LURE') {
        if (actor.cooldowns.LURE > 0 || actor.energy < 30) return;
        actor.energy -= 30;
        actor.cooldowns.LURE = 7.0;
        if (isAttacker) {
          const droneHp = 16 + stats.lurePotency * 3;
          const droneDmg = 14 + stats.lurePotency * 2;
          raid.drones.push({
            id: raid.nextEntityId++,
            owner: 'ATTACKER',
            kind: 'RAID_STALKER',
            x: originX,
            y: originY,
            vx: 0,
            vy: 0,
            hp: droneHp,
            maxHp: droneHp,
            ttl: 12,
            damage: droneDmg,
          });
          this.pushRaidEvent(raid, `${raid.attackerCallsign} LAUNCHED RAID DRONE`);
        } else {
          const lureR = stats.lureRadius;
          raid.lureFields.push({
            id: raid.nextEntityId++,
            x: tx,
            y: ty,
            ttl: 4.5 + stats.lurePotency * 0.8,
            radius: lureR,
          });
          raid.pings.push({
            id: raid.nextEntityId++,
            x: tx,
            y: ty,
            radius: 0.03,
            maxRadius: lureR,
            color: '#33ff88',
            alpha: 1,
          });
          if (Math.hypot(raid.attackerSub.x - tx, raid.attackerSub.y - ty) <= lureR) {
            raid.attackerSub.revealedTimer = Math.max(raid.attackerSub.revealedTimer, 2.2);
            this.pushRaidEvent(raid, 'ACOUSTIC LURE DISRUPTED RAIDER');
          } else {
            this.pushRaidEvent(raid, 'DEFENDER DEPLOYED COUNTER-LURE');
          }
        }
      } else if (kind === 'BUOY' && tools.includes('BUOY')) {
        if (actor.cooldowns.BUOY > 0 || actor.energy < 25) return;
        actor.energy -= 25;
        actor.cooldowns.BUOY = 7.0;
        raid.drones.push({
          id: raid.nextEntityId++,
          owner: 'ATTACKER',
          kind: 'SONAR_BUOY',
          x: tx,
          y: ty,
          vx: 0,
          vy: 0,
          hp: 10,
          maxHp: 10,
          ttl: 20,
          damage: 0,
        });
      } else if (kind === 'EMP_BURST' && specials.includes('EMP_BURST')) {
        if (actor.cooldowns.EMP_BURST > 0 || actor.energy < 45) return;
        actor.energy -= 45;
        actor.cooldowns.EMP_BURST = 16.0;
        raid.pings.push({
          id: raid.nextEntityId++,
          x: originX,
          y: originY,
          radius: 0.04,
          maxRadius: stats.empRadius,
          color: '#00e5ff',
          alpha: 1,
        });
        if (isAttacker) {
          if (Math.hypot(originX, originY) <= stats.empRadius + 0.05) {
            raid.defenderBase.shieldBrokenTimer = 4.0;
            raid.defenderBase.shield = 0;
            this.applyDamageToBase(raid, stats.empDamage);
            this.pushRaidEvent(raid, `RAIDER EMP HIT BASE (-${stats.empDamage})`);
          }
        } else {
          for (let di = raid.drones.length - 1; di >= 0; di--) {
            const d = raid.drones[di];
            if (d.owner === 'ATTACKER' && Math.hypot(d.x, d.y) <= stats.empRadius) {
              raid.drones.splice(di, 1);
            }
          }
          if (Math.hypot(raid.attackerSub.x, raid.attackerSub.y) <= stats.empRadius + 0.05) {
            this.applyDamageToAttacker(raid, stats.empDamage);
            raid.attackerSub.revealedTimer = 4.0;
            this.pushRaidEvent(raid, `BASE EMP HIT RAIDER (-${stats.empDamage})`);
          }
        }
      } else if (kind === 'OVERCLOCK' && specials.includes('OVERCLOCK')) {
        if (actor.cooldowns.OVERCLOCK > 0 || actor.energy < 35) return;
        actor.energy -= 35;
        actor.cooldowns.OVERCLOCK = 22.0;
        actor.overclockTimer = stats.overclockDuration;
        this.pushRaidEvent(
          raid,
          `${isAttacker ? raid.attackerCallsign : raid.defenderCallsign} OVERCLOCKED`
        );
      } else if (kind === 'NANITE_SEAL' && specials.includes('NANITE_SEAL')) {
        if (actor.cooldowns.NANITE_SEAL > 0 || actor.energy < 50) return;
        actor.energy -= 50;
        actor.cooldowns.NANITE_SEAL = 24.0;
        actor.hp = Math.min(actor.maxHp, actor.hp + stats.naniteHeal);
        this.pushRaidEvent(
          raid,
          `${isAttacker ? raid.attackerCallsign : raid.defenderCallsign} REPAIRED +${stats.naniteHeal}`
        );
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    const stationId = this.wsToStationId.get(ws);
    this.wsToStationId.delete(ws);
    if (!stationId) return;
    const station = this.stations.get(stationId);
    if (station) {
      if (station.activeRaidId) {
        const raid = this.raids.get(station.activeRaidId);
        if (raid) {
          const isAttacker = raid.attackerId === station.stationId;
          this.endRaid(
            raid,
            isAttacker ? 'DEFENDER' : 'ATTACKER',
            `${station.callsign} disconnected.`
          );
          this.stopTickingIfIdle();
        }
      }
      this.stations.delete(stationId);
    }
    this.broadcastAllRelevantPeers();
    try {
      if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) {
        ws.close(code, reason);
      } else {
        ws.close();
      }
    } catch {
      // Already closed.
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close(1011, 'websocket error');
    } catch {
      // Already closed.
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, service: 'signal-zero-wifi-raid' });
    }

    if (url.pathname === '/ws') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('Expected Upgrade: websocket', { status: 426 });
      }
      const stub = env.RAID_HUB.getByName('global');
      return stub.fetch(request);
    }

    return new Response(
      'SIGNAL // ZERO Wi-Fi Raid hub. Connect a WebSocket to /ws (see the game at https://zero-signal.pages.dev).',
      { status: 200, headers: { 'Content-Type': 'text/plain' } }
    );
  },
};
