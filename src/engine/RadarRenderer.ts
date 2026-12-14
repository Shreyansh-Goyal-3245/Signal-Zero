import {
  CYAN_PULSE,
  DEEP_ABYSS,
  ENTITY_BLUEPRINTS,
  HAZARD_ORANGE,
  HOSTILE_CRIMSON,
  MIMIC_VIOLET,
  PHOSPHOR_GREEN,
  UNKNOWN_COLOR,
} from '../data/entities';
import {
  RADAR_MAX_KM,
  STATION_IMPACT_RADIUS,
} from './radarMath';
import type {
  AbilityMode,
  AcousticLure,
  BossEntity,
  CursorTelemetry,
  FloatingCallout,
  InterceptorDrone,
  PooledParticle,
  RadarBlip,
  RaidStateSnapshot,
  RailTorpedo,
  SectorBlindSpot,
  SonarBuoy,
  SonarWave,
  TurretBeam,
} from '../types/game';

export interface RadarRenderState {
  sweepDeg: number;
  blips: RadarBlip[];
  boss: BossEntity | null;
  sonarWaves: SonarWave[];
  drones: InterceptorDrone[];
  torpedoes: RailTorpedo[];
  lures: AcousticLure[];
  buoys: SonarBuoy[];
  turretBeams: TurretBeam[];
  particles: PooledParticle[];
  callouts: FloatingCallout[];
  cursor: CursorTelemetry;
  activeAbility: AbilityMode;
  pingRadius: number;
  blastRadius: number;
  lureRadius: number;
  buoyRadius: number;
  turretRange: number;
  hasShield: boolean;
  shieldActive: boolean;
  blindSpot?: SectorBlindSpot | null;
  shakeOffsetX: number;
  shakeOffsetY: number;
  isIdleDemo: boolean;
  hullFlashAlpha: number;
  overclockActive: boolean;
  subsystemGlitch: boolean;
  raidState: RaidStateSnapshot | null;
}

export interface RadarViewportMetrics {
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  radius: number;
}

export class RadarRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private gridCacheCanvas: HTMLCanvasElement;
  private gridCacheCtx: CanvasRenderingContext2D | null;
  private sweepCacheCanvas: HTMLCanvasElement;
  private sweepCacheCtx: CanvasRenderingContext2D | null;
  private cachedDpr = 1;
  private metrics: RadarViewportMetrics = {
    width: 600,
    height: 600,
    centerX: 300,
    centerY: 300,
    radius: 260,
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context.');
    }
    this.ctx = context;
    this.gridCacheCanvas = document.createElement('canvas');
    this.gridCacheCtx = this.gridCacheCanvas.getContext('2d');
    this.sweepCacheCanvas = document.createElement('canvas');
    this.sweepCacheCtx = this.sweepCacheCanvas.getContext('2d');
    this.resize(canvas.clientWidth || 640, canvas.clientHeight || 640);
  }

  public resize(cssWidth: number, cssHeight: number): RadarViewportMetrics {
    const w = Math.max(240, Math.floor(cssWidth));
    const h = Math.max(240, Math.floor(cssHeight));
    const dpr =
      typeof navigator !== 'undefined' && navigator.webdriver
        ? 1
        : Math.min(window.devicePixelRatio || 1, 2);

    this.cachedDpr = dpr;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const minDim = Math.min(w, h);
    const radius = Math.max(96, Math.floor(minDim * 0.39));

    this.metrics = {
      width: w,
      height: h,
      centerX: w / 2,
      centerY: h / 2,
      radius,
    };

    this.rebuildGridCache();
    this.rebuildSweepCache();
    return this.metrics;
  }

  public getMetrics(): RadarViewportMetrics {
    return this.metrics;
  }

  private rebuildGridCache(): void {
    const { width, height, centerX, centerY, radius } = this.metrics;
    const dpr = this.cachedDpr;
    this.gridCacheCanvas.width = Math.floor(width * dpr);
    this.gridCacheCanvas.height = Math.floor(height * dpr);
    const gctx = this.gridCacheCtx;
    if (!gctx) return;

    gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    gctx.fillStyle = DEEP_ABYSS;
    gctx.fillRect(0, 0, width, height);

    gctx.save();
    gctx.translate(centerX, centerY);

    const bgGrad = gctx.createRadialGradient(0, 0, radius * 0.05, 0, 0, radius * 1.05);
    bgGrad.addColorStop(0, 'rgba(12, 42, 28, 0.38)');
    bgGrad.addColorStop(0.7, 'rgba(5, 20, 14, 0.28)');
    bgGrad.addColorStop(1, 'rgba(3, 8, 6, 0)');
    gctx.fillStyle = bgGrad;
    gctx.beginPath();
    gctx.arc(0, 0, radius * 1.02, 0, Math.PI * 2);
    gctx.fill();

    this.drawGrid(gctx, radius);
    gctx.restore();
  }

  private rebuildSweepCache(): void {
    const { radius } = this.metrics;
    const dpr = this.cachedDpr;
    const size = radius * 2;
    this.sweepCacheCanvas.width = Math.floor(size * dpr);
    this.sweepCacheCanvas.height = Math.floor(size * dpr);
    const sctx = this.sweepCacheCtx;
    if (!sctx) return;

    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, size, size);
    sctx.save();
    sctx.translate(radius, radius);

    const trailSpanRad = (48 * Math.PI) / 180;
    const slices = 12;
    for (let i = 0; i < slices; i++) {
      const t0 = i / slices;
      const t1 = (i + 1) / slices;
      const a0 = -trailSpanRad * (1 - t0);
      const a1 = -trailSpanRad * (1 - t1);
      const alpha = 0.015 + 0.16 * Math.pow(t1, 2.2);

      sctx.fillStyle = `rgba(51, 255, 136, ${alpha.toFixed(3)})`;
      sctx.beginPath();
      sctx.moveTo(0, 0);
      sctx.arc(0, 0, radius, a0, a1);
      sctx.closePath();
      sctx.fill();
    }

    sctx.strokeStyle = 'rgba(51, 255, 136, 0.24)';
    sctx.lineWidth = 6;
    sctx.beginPath();
    sctx.moveTo(0, 0);
    sctx.lineTo(radius, 0);
    sctx.stroke();

    sctx.strokeStyle = PHOSPHOR_GREEN;
    sctx.lineWidth = 2;
    sctx.beginPath();
    sctx.moveTo(0, 0);
    sctx.lineTo(radius, 0);
    sctx.stroke();
    sctx.restore();
  }

  public render(state: RadarRenderState): void {
    const { ctx, metrics } = this;
    const { width, height, centerX, centerY, radius } = metrics;

    const glitchShift =
      state.subsystemGlitch && Math.random() < 0.18 ? (Math.random() - 0.5) * 6 : 0;

    ctx.fillStyle = DEEP_ABYSS;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(
      this.gridCacheCanvas,
      state.shakeOffsetX + glitchShift,
      state.shakeOffsetY,
      width,
      height
    );

    ctx.save();
    ctx.translate(centerX + state.shakeOffsetX + glitchShift, centerY + state.shakeOffsetY);

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.clip();

    if (state.blindSpot) {
      this.drawBlindSpot(radius, state.blindSpot);
    }

    this.drawSweep(radius, state.sweepDeg, state.overclockActive);

    if (state.raidState) {
      this.drawRaidArena(radius, state.raidState);
    } else {
      this.drawLures(radius, state.lures);
      this.drawBuoys(radius, state.buoys);
      this.drawSonarWaves(radius, state.sonarWaves);
      this.drawBlips(radius, state.blips);

      if (state.boss) {
        this.drawBoss(radius, state.boss);
      }

      this.drawDrones(radius, state.drones);
      this.drawTorpedoes(radius, state.torpedoes);
      this.drawTurretBeams(radius, state.turretBeams);
    }

    this.drawParticles(radius, state.particles);

    if (!state.raidState) {
      this.drawStationCore(radius, state.turretRange, state.hasShield, state.shieldActive);
    }

    if (!state.isIdleDemo && state.cursor.active) {
      this.drawCursorReticle(
        radius,
        state.cursor,
        state.activeAbility,
        state.pingRadius,
        state.blastRadius,
        state.lureRadius,
        state.buoyRadius,
        state.raidState
      );
    }

    this.drawCallouts(radius, state.callouts);
    ctx.restore();

    // Outer bezel rim
    ctx.save();
    ctx.strokeStyle = state.raidState
      ? 'rgba(255, 59, 59, 0.28)'
      : state.overclockActive
      ? 'rgba(255, 176, 0, 0.28)'
      : 'rgba(51, 255, 136, 0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = state.raidState
      ? 'rgba(255, 59, 59, 0.78)'
      : state.overclockActive
      ? 'rgba(255, 176, 0, 0.85)'
      : 'rgba(51, 255, 136, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (!state.isIdleDemo && !state.raidState) {
      this.drawThreatPerimeterTicks(radius, state.blips, state.boss);
    }

    if (state.hullFlashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 59, 59, ${state.hullFlashAlpha * 0.28})`;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawThreatPerimeterTicks(
    radius: number,
    blips: RadarBlip[],
    boss: BossEntity | null
  ): void {
    const { ctx } = this;
    const drawTick = (x: number, y: number, color: string) => {
      const ang = Math.atan2(y, x);
      const rOuter = radius + 8;
      const rInner = radius + 2;
      const spread = 0.045;
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * rInner, Math.sin(ang) * rInner);
      ctx.lineTo(Math.cos(ang - spread) * rOuter, Math.sin(ang - spread) * rOuter);
      ctx.lineTo(Math.cos(ang + spread) * rOuter, Math.sin(ang + spread) * rOuter);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    for (const blip of blips) {
      if (!blip.dying && blip.telegraphTimer > 0 && ENTITY_BLUEPRINTS[blip.archetype].hullDamage > 0) {
        drawTick(blip.x, blip.y, HOSTILE_CRIMSON);
      }
    }
    if (boss && !boss.dying && boss.pendingAction !== null) {
      drawTick(boss.x, boss.y, UNKNOWN_COLOR);
    }
  }

  private drawBlindSpot(radius: number, blindSpot: SectorBlindSpot): void {
    const { ctx } = this;
    const startRad = ((blindSpot.centerBearingDeg - blindSpot.halfSpanDeg - 90) * Math.PI) / 180;
    const endRad = ((blindSpot.centerBearingDeg + blindSpot.halfSpanDeg - 90) * Math.PI) / 180;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 140, 36, 0.08)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, startRad, endRad);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 140, 36, 0.36)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(startRad) * radius, Math.sin(startRad) * radius);
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(endRad) * radius, Math.sin(endRad) * radius);
    ctx.stroke();
    ctx.setLineDash([]);

    const midRad = ((blindSpot.centerBearingDeg - 90) * Math.PI) / 180;
    ctx.fillStyle = 'rgba(255, 140, 36, 0.68)';
    ctx.font = '10px "Share Tech Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      blindSpot.label,
      Math.cos(midRad) * radius * 0.78,
      Math.sin(midRad) * radius * 0.78
    );
    ctx.restore();
  }

  private drawGrid(ctx: CanvasRenderingContext2D, radius: number): void {
    const ringRatios = [0.25, 0.5, 0.75, 1.0];
    ctx.save();
    ctx.font = '11px "Share Tech Mono", "IBM Plex Mono", monospace';
    ctx.textBaseline = 'middle';

    ringRatios.forEach((ratio, idx) => {
      const r = radius * ratio;
      ctx.strokeStyle =
        idx === 3 ? 'rgba(51, 255, 136, 0.42)' : 'rgba(51, 255, 136, 0.18)';
      ctx.lineWidth = 1;
      if (idx === 0) ctx.setLineDash([4, 4]);
      else ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      if (idx < 3) {
        const km = (RADAR_MAX_KM * ratio).toFixed(2);
        ctx.fillStyle = 'rgba(51, 255, 136, 0.45)';
        ctx.fillText(`${km}KM`, 6, -r + 9);
      }
    });
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(51, 255, 136, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-radius, 0);
    ctx.lineTo(radius, 0);
    ctx.moveTo(0, -radius);
    ctx.lineTo(0, radius);
    const diag = radius * 0.7071;
    ctx.moveTo(-diag, -diag);
    ctx.lineTo(diag, diag);
    ctx.moveTo(diag, -diag);
    ctx.lineTo(-diag, diag);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let deg = 0; deg < 360; deg += 5) {
      const rad = ((deg - 90) * Math.PI) / 180;
      const isMajor = deg % 30 === 0;
      const isMedium = deg % 15 === 0;
      const inner = radius - (isMajor ? 10 : isMedium ? 6 : 3);
      const outer = radius;

      ctx.strokeStyle = isMajor
        ? 'rgba(51, 255, 136, 0.6)'
        : 'rgba(51, 255, 136, 0.24)';
      ctx.lineWidth = isMajor ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
      ctx.lineTo(Math.cos(rad) * outer, Math.sin(rad) * outer);
      ctx.stroke();

      if (isMajor) {
        const labelR = radius + 18;
        const lx = Math.cos(rad) * labelR;
        const ly = Math.sin(rad) * labelR;
        ctx.fillStyle =
          deg === 0 ? 'rgba(51, 255, 136, 0.92)' : 'rgba(51, 255, 136, 0.58)';
        ctx.font =
          deg === 0
            ? 'bold 12px "Share Tech Mono", monospace'
            : '11px "Share Tech Mono", monospace';
        ctx.fillText(`${deg.toString().padStart(3, '0')}°`, lx, ly);
      }
    }

    ctx.restore();
  }

  private drawSweep(radius: number, sweepDeg: number, overclockActive: boolean): void {
    const { ctx } = this;
    const headRad = ((sweepDeg - 90) * Math.PI) / 180;
    ctx.save();
    ctx.rotate(headRad);
    ctx.drawImage(this.sweepCacheCanvas, -radius, -radius, radius * 2, radius * 2);
    if (overclockActive) {
      ctx.strokeStyle = UNKNOWN_COLOR;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(radius, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawLures(radius: number, lures: AcousticLure[]): void {
    const { ctx } = this;
    for (const lure of lures) {
      const px = lure.x * radius;
      const py = lure.y * radius;
      const lifeRatio = Math.max(0, lure.ttl / lure.maxTtl);
      const pulse = lure.pulsePhase % 1;

      ctx.save();
      ctx.strokeStyle = `rgba(0, 229, 255, ${0.18 * lifeRatio})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(px, py, lure.attractRadius * radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = `rgba(0, 229, 255, ${(1 - pulse) * 0.75 * lifeRatio})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, (0.02 + pulse * 0.08) * radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = CYAN_PULSE;
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = CYAN_PULSE;
      ctx.font = '10px "Share Tech Mono", monospace';
      ctx.fillText(`LURE ${lure.ttl.toFixed(1)}S`, px + 8, py - 6);
      ctx.restore();
    }
  }

  private drawBuoys(radius: number, buoys: SonarBuoy[]): void {
    const { ctx } = this;
    for (const buoy of buoys) {
      const px = buoy.x * radius;
      const py = buoy.y * radius;
      const lifeRatio = Math.max(0, buoy.ttl / buoy.maxTtl);
      const pulse = buoy.pulsePhase % 1;

      ctx.save();
      ctx.fillStyle = `rgba(0, 229, 255, ${0.05 * lifeRatio})`;
      ctx.beginPath();
      ctx.arc(px, py, buoy.revealRadius * radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(0, 229, 255, ${0.42 * lifeRatio})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(px, py, buoy.revealRadius * radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = `rgba(51, 255, 136, ${(1 - pulse) * 0.65 * lifeRatio})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, (0.03 + pulse * buoy.revealRadius * 0.7) * radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = PHOSPHOR_GREEN;
      ctx.strokeStyle = CYAN_PULSE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(px - 3.5, py - 3.5, 7, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = CYAN_PULSE;
      ctx.font = '10px "Share Tech Mono", monospace';
      ctx.fillText(`BUOY ${Math.ceil(buoy.ttl)}S`, px + 8, py - 6);
      ctx.restore();
    }
  }

  private drawSonarWaves(radius: number, waves: SonarWave[]): void {
    const { ctx } = this;
    for (const wave of waves) {
      const px = wave.x * radius;
      const py = wave.y * radius;
      const r = wave.radius * radius;

      ctx.save();
      ctx.strokeStyle = wave.color;
      ctx.globalAlpha = Math.max(0, wave.alpha * 0.28);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = Math.max(0, wave.alpha);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.stroke();

      if (r > 14) {
        ctx.globalAlpha = Math.max(0, wave.alpha * 0.45);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, py, r * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawBlips(radius: number, blips: RadarBlip[]): void {
    const { ctx } = this;
    for (const blip of blips) {
      const px = blip.x * radius;
      const py = blip.y * radius;
      const bp = ENTITY_BLUEPRINTS[blip.archetype];

      // Mimic spoofs Friendly green until exposed!
      const isSpoofingFriendly = blip.archetype === 'MIMIC' && !blip.mimicExposed;
      const baseColor = !blip.identified
        ? UNKNOWN_COLOR
        : isSpoofingFriendly
        ? PHOSPHOR_GREEN
        : bp.color;
      const drawAlpha = blip.dying ? Math.max(0, blip.dyingTimer / 0.35) : blip.alpha;

      ctx.save();
      for (let i = 0; i < blip.trail.length; i++) {
        const pt = blip.trail[i];
        const ratio = (i + 1) / (blip.trail.length + 1);
        ctx.fillStyle = baseColor;
        ctx.globalAlpha = drawAlpha * ratio * 0.42;
        ctx.beginPath();
        ctx.arc(pt.x * radius, pt.y * radius, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = drawAlpha;
      const color = blip.hitFlashTimer > 0 ? '#ffffff' : baseColor;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;

      if (!blip.dying && blip.telegraphTimer > 0 && bp.hullDamage > 0) {
        const pulse = (Math.sin(blip.age * 16) + 1) * 0.5;
        ctx.save();
        ctx.strokeStyle = HOSTILE_CRIMSON;
        ctx.globalAlpha = Math.max(drawAlpha, 0.65) * (0.45 + 0.55 * pulse);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, 13 + pulse * 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (blip.stunTimer && blip.stunTimer > 0 && !blip.dying) {
        ctx.save();
        ctx.strokeStyle = CYAN_PULSE;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.arc(px, py, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (!blip.identified) {
        const s = 6.5;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(px, py - s);
        ctx.lineTo(px + s, py);
        ctx.lineTo(px, py + s);
        ctx.lineTo(px - s, py);
        ctx.closePath();
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fill();

        if (drawAlpha > 0.32) {
          ctx.font = 'bold 11px "Share Tech Mono", monospace';
          ctx.fillText('?', px + 9, py - 6);
        }
      } else if (isSpoofingFriendly || blip.archetype === 'FRIENDLY') {
        if (isSpoofingFriendly && (blip.mimicPingCount ?? 0) === 1 && Math.sin(blip.age * 14) > 0) {
          ctx.save();
          ctx.strokeStyle = UNKNOWN_COLOR;
          ctx.globalAlpha = drawAlpha * 0.55;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(px, py, 9.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, Math.PI * 2);
        ctx.fill();

        if (drawAlpha > 0.25) {
          ctx.font = '10px "Share Tech Mono", monospace';
          ctx.fillText(isSpoofingFriendly ? 'FRIENDLY?' : 'FRIENDLY', px + 10, py - 4);
        }
      } else if (blip.archetype === 'MIMIC') {
        // Jagged Violet Star
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4 + blip.age * 2;
          const r = k % 2 === 0 ? 8.5 : 4;
          const vx = px + Math.cos(a) * r;
          const vy = py + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();
        if (drawAlpha > 0.25) {
          ctx.font = 'bold 10px "Share Tech Mono", monospace';
          ctx.fillStyle = MIMIC_VIOLET;
          ctx.fillText(`MIMIC [${blip.hp}/${blip.maxHp}]`, px + 11, py - 5);
        }
      } else if (blip.archetype === 'MINE_LAYER') {
        ctx.lineWidth = 2;
        ctx.strokeRect(px - 7, py - 7, 14, 14);
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
        if (drawAlpha > 0.25) {
          ctx.font = '10px "Share Tech Mono", monospace';
          ctx.fillText(`DRIFTER [${blip.hp}/${blip.maxHp}]`, px + 11, py - 5);
        }
      } else if (blip.archetype === 'MINE') {
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 + Math.PI / 4;
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(a) * 4, py + Math.sin(a) * 4);
          ctx.lineTo(px + Math.cos(a) * 7.5, py + Math.sin(a) * 7.5);
          ctx.stroke();
        }
        if (drawAlpha > 0.35) {
          ctx.font = '9px "Share Tech Mono", monospace';
          ctx.fillStyle = HAZARD_ORANGE;
          ctx.fillText('MINE', px + 9, py - 4);
        }
      } else if (blip.archetype === 'LEVIATHAN') {
        const s = 9;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const vx = px + Math.cos(a) * s;
          const vy = py + Math.sin(a) * s;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(px, py, 3.4, 0, Math.PI * 2);
        ctx.fill();

        if (drawAlpha > 0.25) {
          ctx.font = '10px "Share Tech Mono", monospace';
          ctx.fillText(`HOSTILE · LEVIATHAN [${blip.hp}/${blip.maxHp}]`, px + 12, py - 5);
        }
      } else if (blip.archetype === 'STALKER') {
        const rad = ((blip.headingDeg - 90) * Math.PI) / 180;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rad);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-6, -5.5);
        ctx.lineTo(-3.5, 0);
        ctx.lineTo(-6, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (drawAlpha > 0.25) {
          ctx.font = '10px "Share Tech Mono", monospace';
          const tag = blip.pingBoostTimer > 0 ? 'HOSTILE · STALKER!' : 'HOSTILE · STALKER';
          ctx.fillText(tag, px + 11, py - 5);
        }
      } else if (blip.archetype === 'DECOY') {
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(px, py, 6.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (drawAlpha > 0.25) {
          ctx.font = '10px "Share Tech Mono", monospace';
          ctx.fillText('DECOY ECHO', px + 10, py - 4);
        }
      }

      ctx.restore();
    }
  }

  private drawBoss(radius: number, boss: BossEntity): void {
    const { ctx } = this;
    const px = boss.x * radius;
    const py = boss.y * radius;
    const drawAlpha = boss.dying ? Math.max(0, boss.dyingTimer / 0.65) : boss.alpha;
    const baseColor =
      boss.hitFlashTimer > 0
        ? '#ffffff'
        : boss.bossId === 'SIREN_MATRIARCH'
        ? '#ff4d6d'
        : HOSTILE_CRIMSON;

    ctx.save();
    for (let i = 0; i < boss.trail.length; i++) {
      const pt = boss.trail[i];
      const ratio = (i + 1) / (boss.trail.length + 1);
      ctx.fillStyle = baseColor;
      ctx.globalAlpha = drawAlpha * ratio * 0.4;
      ctx.beginPath();
      ctx.arc(pt.x * radius, pt.y * radius, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = drawAlpha;

    if (!boss.dying && boss.pendingAction !== null) {
      const pulse = (Math.sin(boss.age * 22) + 1) * 0.5;
      ctx.save();
      ctx.strokeStyle = UNKNOWN_COLOR;
      ctx.globalAlpha = 0.5 + 0.5 * pulse;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(px, py, 22 + pulse * 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (!boss.dying && boss.shielded) {
      ctx.save();
      ctx.strokeStyle = CYAN_PULSE;
      ctx.globalAlpha = Math.max(0.45, drawAlpha);
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(px, py, 19, boss.age * 1.8, boss.age * 1.8 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.strokeStyle = baseColor;
    ctx.fillStyle = baseColor;

    if (boss.bossId === 'SIREN_MATRIARCH') {
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px, py, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();

      for (let k = 0; k < 3; k++) {
        const a = boss.age * 2.2 + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(px + Math.cos(a) * 13, py + Math.sin(a) * 13, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = boss.age * 0.5 + (k * Math.PI) / 4;
        const r = k % 2 === 0 ? 15 : 8.5;
        const vx = px + Math.cos(a) * r;
        const vy = py + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (drawAlpha > 0.22) {
      ctx.font = 'bold 11px "Share Tech Mono", monospace';
      const label = boss.shielded
        ? `${boss.name} [SHIELDED - PING/LURE]`
        : `${boss.name} [PH.${boss.phase} · ${boss.hp}/${boss.maxHp}]`;
      ctx.fillStyle = boss.shielded ? CYAN_PULSE : baseColor;
      ctx.fillText(label, px + 19, py - 6);
    }

    ctx.restore();
  }

  private drawDrones(radius: number, drones: InterceptorDrone[]): void {
    const { ctx } = this;
    for (const drone of drones) {
      const px = drone.x * radius;
      const py = drone.y * radius;
      const tx = drone.targetX * radius;
      const ty = drone.targetY * radius;

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 59, 59, 0.55)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(tx, ty, drone.blastRadius * radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.moveTo(tx - 5, ty);
      ctx.lineTo(tx + 5, ty);
      ctx.moveTo(tx, ty - 5);
      ctx.lineTo(tx, ty + 5);
      ctx.stroke();

      if (drone.trail.length > 1) {
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        drone.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x * radius, pt.y * radius);
          else ctx.lineTo(pt.x * radius, pt.y * radius);
        });
        ctx.lineTo(px, py);
        ctx.stroke();
      }

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawTorpedoes(radius: number, torpedoes: RailTorpedo[]): void {
    const { ctx } = this;
    for (const torp of torpedoes) {
      const px = torp.x * radius;
      const py = torp.y * radius;
      ctx.save();
      if (torp.trail.length > 1) {
        ctx.strokeStyle = 'rgba(255, 176, 0, 0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        torp.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x * radius, pt.y * radius);
          else ctx.lineTo(pt.x * radius, pt.y * radius);
        });
        ctx.lineTo(px, py);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawTurretBeams(radius: number, beams: TurretBeam[]): void {
    const { ctx } = this;
    for (const b of beams) {
      const ratio = Math.max(0, b.ttl / b.maxTtl);
      ctx.save();
      ctx.globalAlpha = ratio;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(b.fromX * radius, b.fromY * radius);
      ctx.lineTo(b.toX * radius, b.toY * radius);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawRaidArena(radius: number, raid: RaidStateSnapshot): void {
    const { ctx } = this;

    // 1. Target / Defender Base at center
    this.drawStationCore(
      radius,
      raid.defenderBase.turretRange,
      raid.defenderBase.maxShield > 0,
      raid.defenderBase.shield > 0 && raid.defenderBase.shieldBrokenTimer <= 0
    );

    ctx.save();
    ctx.font = 'bold 11px "Share Tech Mono", monospace';
    ctx.fillStyle = raid.role === 'ATTACKER' ? HOSTILE_CRIMSON : PHOSPHOR_GREEN;
    ctx.textAlign = 'center';
    ctx.fillText(
      `${raid.defenderCallsign} BASE [${Math.ceil(raid.defenderBase.hp)}/${raid.defenderBase.maxHp}]`,
      0,
      26
    );
    ctx.restore();

    // 2. Pings
    for (const p of raid.pings) {
      ctx.save();
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x * radius, p.y * radius, p.radius * radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Drones & Buoys
    for (const d of raid.drones) {
      const px = d.x * radius;
      const py = d.y * radius;
      ctx.save();
      if (d.kind === 'SONAR_BUOY') {
        ctx.fillStyle = 'rgba(0, 229, 255, 0.05)';
        ctx.beginPath();
        ctx.arc(px, py, 0.24 * radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = CYAN_PULSE;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(px, py, 0.24 * radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = CYAN_PULSE;
        ctx.fillRect(px - 4, py - 4, 8, 8);
        ctx.font = '9px "Share Tech Mono", monospace';
        ctx.fillText('BUOY', px + 7, py - 4);
      } else {
        const ang = Math.atan2(-d.y, -d.x);
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillStyle = HOSTILE_CRIMSON;
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-5, -4.5);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-5, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.rotate(-ang);
        ctx.font = '9px "Share Tech Mono", monospace';
        ctx.fillText(`DRONE [${Math.ceil(d.hp)}]`, 8, -4);
      }
      ctx.restore();
    }

    // 4. Projectiles
    for (const pr of raid.projectiles) {
      const px = pr.x * radius;
      const py = pr.y * radius;
      const pColor =
        pr.owner === 'ATTACKER'
          ? UNKNOWN_COLOR
          : pr.kind === 'TURRET_BOLT'
          ? PHOSPHOR_GREEN
          : CYAN_PULSE;

      ctx.save();
      const spd = Math.hypot(pr.vx, pr.vy);
      if (spd > 0.01 && (pr.kind === 'TORPEDO' || pr.kind === 'TURRET_BOLT')) {
        const ux = pr.vx / spd;
        const uy = pr.vy / spd;
        const tailLen = pr.kind === 'TORPEDO' ? 22 : 14;
        ctx.strokeStyle = pColor;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = pr.kind === 'TORPEDO' ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(px - ux * tailLen, py - uy * tailLen);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = pColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, pr.kind === 'TORPEDO' ? 4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (pr.kind === 'INTERCEPTOR') {
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.45)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(pr.targetX * radius, pr.targetY * radius, pr.blastRadius * radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Attacker Raider Sub
    const sub = raid.attackerSub;
    const sx = sub.x * radius;
    const sy = sub.y * radius;
    const isVisibleToDefender =
      raid.role === 'ATTACKER' || sub.revealedTimer > 0 || Math.hypot(sub.x, sub.y) < 0.35;
    // Stealth: a raider the defender has not detected (not pinged/revealed
    // and outside close base sensors) is not drawn at all — no ghost marker
    // giving away their position. They can stay out at range and hide.
    if (raid.role === 'DEFENDER' && !isVisibleToDefender) return;
    const subAlpha = 1.0;

    ctx.save();
    ctx.globalAlpha = subAlpha;
    if (sub.overclockTimer > 0) {
      ctx.strokeStyle = UNKNOWN_COLOR;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (sub.shield > 0) {
      ctx.strokeStyle = CYAN_PULSE;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(sx, sy, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const rad = ((sub.headingDeg - 90) * Math.PI) / 180;
    ctx.translate(sx, sy);
    ctx.rotate(rad);

    // Subtle cavitation wake behind sub
    ctx.strokeStyle = raid.role === 'ATTACKER' ? 'rgba(255, 176, 0, 0.45)' : 'rgba(255, 59, 59, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-7, -3);
    ctx.lineTo(-16, -5);
    ctx.moveTo(-7, 3);
    ctx.lineTo(-16, 5);
    ctx.stroke();

    ctx.fillStyle = raid.role === 'ATTACKER' ? UNKNOWN_COLOR : HOSTILE_CRIMSON;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-8, -7);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = subAlpha;
    // The victim only ever sees the generic "Player" contact (the server
    // also masks the callsign); the attacker sees their own callsign.
    const subName = raid.role === 'DEFENDER' ? 'Player' : raid.attackerCallsign;
    ctx.font = 'bold 10px "Share Tech Mono", monospace';
    ctx.fillStyle = raid.role === 'ATTACKER' ? UNKNOWN_COLOR : HOSTILE_CRIMSON;
    ctx.fillText(
      `${subName} [${Math.ceil(sub.hp)}/${sub.maxHp}]${sub.revealedTimer > 0 ? ' · LOCKED' : ''}`,
      sx + 14,
      sy - 10
    );
    // Hull health bar (and shield bar when shielded) above the sub.
    const barW = 42;
    const hpRatio = sub.maxHp > 0 ? Math.max(0, Math.min(1, sub.hp / sub.maxHp)) : 0;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(sx - barW / 2, sy - 27, barW, 4);
    ctx.fillStyle = raid.role === 'ATTACKER' ? UNKNOWN_COLOR : HOSTILE_CRIMSON;
    ctx.fillRect(sx - barW / 2, sy - 27, barW * hpRatio, 4);
    if (sub.maxShield > 0 && sub.shield > 0) {
      const shieldRatio = Math.max(0, Math.min(1, sub.shield / sub.maxShield));
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(sx - barW / 2, sy - 22, barW, 2);
      ctx.fillStyle = CYAN_PULSE;
      ctx.fillRect(sx - barW / 2, sy - 22, barW * shieldRatio, 2);
    }
    ctx.restore();
  }

  private drawParticles(radius: number, particles: PooledParticle[]): void {
    const { ctx } = this;
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * radius, p.y * radius, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawStationCore(
    radius: number,
    turretRange: number,
    hasShield: boolean,
    shieldActive: boolean
  ): void {
    const { ctx } = this;
    const coreR = STATION_IMPACT_RADIUS * radius;
    ctx.save();

    if (turretRange > 0) {
      ctx.strokeStyle = 'rgba(51, 255, 136, 0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, turretRange * radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (hasShield && shieldActive) {
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, (STATION_IMPACT_RADIUS + 0.025) * radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(51, 255, 136, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = PHOSPHOR_GREEN;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 - Math.PI / 6;
      const vx = Math.cos(a) * 5.5;
      const vy = Math.sin(a) * 5.5;
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawCursorReticle(
    radius: number,
    cursor: CursorTelemetry,
    ability: AbilityMode,
    pingRadius: number,
    blastRadius: number,
    lureRadius: number,
    buoyRadius: number,
    raidState: RaidStateSnapshot | null = null
  ): void {
    const { ctx } = this;
    const dist = Math.hypot(cursor.x, cursor.y);
    if (dist > 1.02) return;

    const px = cursor.x * radius;
    const py = cursor.y * radius;

    let previewR = pingRadius * radius;
    let color = CYAN_PULSE;
    if (ability === 'INTERCEPTOR') {
      previewR = blastRadius * radius;
      color = HOSTILE_CRIMSON;
    } else if (ability === 'LURE') {
      previewR = lureRadius * radius;
      color = PHOSPHOR_GREEN;
    } else if (ability === 'BUOY') {
      previewR = buoyRadius * radius;
      color = CYAN_PULSE;
    } else if (ability === 'TORPEDO') {
      previewR = 0.05 * radius;
      color = UNKNOWN_COLOR;
    }

    ctx.save();
    if (ability === 'TORPEDO') {
      const ox = raidState?.role === 'ATTACKER' ? raidState.attackerSub.x * radius : 0;
      const oy = raidState?.role === 'ATTACKER' ? raidState.attackerSub.y * radius : 0;
      const dx = px - ox;
      const dy = py - oy;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        ctx.strokeStyle = UNKNOWN_COLOR;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + (dx / len) * radius * 1.4, oy + (dy / len) * radius * 1.4);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(px, py, previewR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(px - 8, py);
    ctx.lineTo(px + 8, py);
    ctx.moveTo(px, py - 8);
    ctx.lineTo(px, py + 8);
    ctx.stroke();
    ctx.restore();
  }

  private drawCallouts(radius: number, callouts: FloatingCallout[]): void {
    const { ctx } = this;
    for (const c of callouts) {
      const ratio = Math.max(0, c.ttl / c.maxTtl);
      const liftY = (1 - ratio) * 20;
      const px = c.x * radius;
      const py = c.y * radius - liftY - 12;

      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      ctx.font = 'bold 12px "Share Tech Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#030806';
      ctx.fillText(c.text, px + 1, py + 1);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, px, py);
      ctx.restore();
    }
  }
}
