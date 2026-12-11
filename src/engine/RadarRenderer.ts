import {
  CYAN_PULSE,
  DEEP_ABYSS,
  ENTITY_BLUEPRINTS,
  HOSTILE_CRIMSON,
  PHOSPHOR_GREEN,
  UNKNOWN_COLOR,
} from '../data/entities';
import {
  RADAR_MAX_KM,
  SONAR_PING_RADIUS,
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
  SonarWave,
} from '../types/game';

export interface RadarRenderState {
  sweepDeg: number;
  blips: RadarBlip[];
  boss: BossEntity | null;
  sonarWaves: SonarWave[];
  drones: InterceptorDrone[];
  lures: AcousticLure[];
  particles: PooledParticle[];
  callouts: FloatingCallout[];
  cursor: CursorTelemetry;
  activeAbility: AbilityMode;
  blastRadius: number;
  shakeOffsetX: number;
  shakeOffsetY: number;
  isIdleDemo: boolean;
  hullFlashAlpha: number;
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

    // 1. Blit pre-rendered static background + grid in one GPU-friendly call
    ctx.fillStyle = DEEP_ABYSS;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(
      this.gridCacheCanvas,
      state.shakeOffsetX,
      state.shakeOffsetY,
      width,
      height
    );

    ctx.save();
    ctx.translate(centerX + state.shakeOffsetX, centerY + state.shakeOffsetY);

    // 3. Clip dynamic radar entities inside outer rim
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.clip();

    // Sweep phosphor wedge + leading beam
    this.drawSweep(radius, state.sweepDeg);

    // Acoustic lures
    this.drawLures(radius, state.lures);

    // Active sonar ping rings
    this.drawSonarWaves(radius, state.sonarWaves);

    // Radar blips & trails
    this.drawBlips(radius, state.blips);

    // Active Boss signature
    if (state.boss) {
      this.drawBoss(radius, state.boss);
    }

    // Interceptor drones
    this.drawDrones(radius, state.drones);

    // Pooled explosion & spark particles
    this.drawParticles(radius, state.particles);

    // Station core marker
    this.drawStationCore(radius);

    // Cursor targeting reticle (only during active gameplay)
    if (!state.isIdleDemo && state.cursor.active) {
      this.drawCursorReticle(radius, state.cursor, state.activeAbility, state.blastRadius);
    }

    // Floating text callouts
    this.drawCallouts(radius, state.callouts);

    ctx.restore();

    // Outer bezel rim (phosphor halo + crisp core)
    ctx.save();
    ctx.strokeStyle = 'rgba(51, 255, 136, 0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(51, 255, 136, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Hull breach crimson screen flash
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

  private drawGrid(ctx: CanvasRenderingContext2D, radius: number): void {

    // 4 concentric range rings
    const ringRatios = [0.25, 0.5, 0.75, 1.0];
    ctx.save();
    ctx.font = '11px "Share Tech Mono", "IBM Plex Mono", monospace';
    ctx.textBaseline = 'middle';

    ringRatios.forEach((ratio, idx) => {
      const r = radius * ratio;
      ctx.strokeStyle =
        idx === 3 ? 'rgba(51, 255, 136, 0.42)' : 'rgba(51, 255, 136, 0.18)';
      ctx.lineWidth = idx === 0 ? 1 : 1;
      if (idx === 0) {
        ctx.setLineDash([4, 4]);
      } else {
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // Range distance label along East-Northeast radial
      if (idx < 3) {
        const km = (RADAR_MAX_KM * ratio).toFixed(2);
        ctx.fillStyle = 'rgba(51, 255, 136, 0.45)';
        ctx.fillText(`${km}KM`, 6, -r + 9);
      }
    });
    ctx.setLineDash([]);

    // Crosshair axes (0/180 and 90/270) + faint diagonals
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

    // Degree tick marks (every 5°) and cardinal/30° labels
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
        const label = `${deg.toString().padStart(3, '0')}°`;
        ctx.fillText(label, lx, ly);
      }
    }

    ctx.restore();
  }

  private drawSweep(radius: number, sweepDeg: number): void {
    const { ctx } = this;
    const headRad = ((sweepDeg - 90) * Math.PI) / 180;
    ctx.save();
    ctx.rotate(headRad);
    ctx.drawImage(this.sweepCacheCanvas, -radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  private drawLures(radius: number, lures: AcousticLure[]): void {
    const { ctx } = this;
    for (const lure of lures) {
      const px = lure.x * radius;
      const py = lure.y * radius;
      const lifeRatio = Math.max(0, lure.ttl / lure.maxTtl);
      const pulse = (lure.pulsePhase % 1);

      ctx.save();
      // Attract zone dashed ring
      ctx.strokeStyle = `rgba(0, 229, 255, ${0.18 * lifeRatio})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(px, py, lure.attractRadius * radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Expanding harmonic pulse ring
      ctx.strokeStyle = `rgba(0, 229, 255, ${(1 - pulse) * 0.75 * lifeRatio})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, (0.02 + pulse * 0.08) * radius, 0, Math.PI * 2);
      ctx.stroke();

      // Core beacon icon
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
      const baseColor = blip.identified ? bp.color : UNKNOWN_COLOR;
      const drawAlpha = blip.dying
        ? Math.max(0, blip.dyingTimer / 0.35)
        : blip.alpha;

      ctx.save();
      // Draw velocity trail breadcrumbs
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

      // Threat impact telegraph ring when close to station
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

      if (!blip.identified) {
        // Unknown Amber Diamond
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
          ctx.shadowBlur = 0;
          ctx.font = 'bold 11px "Share Tech Mono", monospace';
          ctx.fillText('?', px + 9, py - 6);
        }
      } else if (blip.archetype === 'LEVIATHAN') {
        // Heavy Armored Hexagonal Silhouette + HP Pips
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
          ctx.shadowBlur = 0;
          ctx.font = '10px "Share Tech Mono", monospace';
          ctx.fillText(`HOSTILE · LEVIATHAN [${blip.hp}/${blip.maxHp}]`, px + 12, py - 5);
        }
      } else if (blip.archetype === 'STALKER') {
        // Sharp Directional Triangle Dart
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
          ctx.shadowBlur = 0;
          ctx.font = '10px "Share Tech Mono", monospace';
          const tag = blip.pingBoostTimer > 0 ? 'HOSTILE · STALKER!' : 'HOSTILE · STALKER';
          ctx.fillText(tag, px + 11, py - 5);
        }
      } else if (blip.archetype === 'DECOY') {
        // Ghostly Echo Dashed Circle
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(px, py, 6.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (drawAlpha > 0.25) {
          ctx.shadowBlur = 0;
          ctx.font = '10px "Share Tech Mono", monospace';
          ctx.fillText('DECOY ECHO', px + 10, py - 4);
        }
      } else {
        // FRIENDLY Supply Drone / Whale Pod
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, Math.PI * 2);
        ctx.fill();

        if (drawAlpha > 0.25) {
          ctx.shadowBlur = 0;
          ctx.font = '10px "Share Tech Mono", monospace';
          ctx.fillText('FRIENDLY', px + 10, py - 4);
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
      ctx.shadowBlur = 0;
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
      // Target coordinate reticle
      ctx.strokeStyle = 'rgba(255, 59, 59, 0.55)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(tx, ty, drone.blastRadius * radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crosshair at target
      ctx.beginPath();
      ctx.moveTo(tx - 5, ty);
      ctx.lineTo(tx + 5, ty);
      ctx.moveTo(tx, ty - 5);
      ctx.lineTo(tx, ty + 5);
      ctx.stroke();

      // Drone exhaust trail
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

      // Vector warhead body
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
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

  private drawStationCore(radius: number): void {
    const { ctx } = this;
    const coreR = STATION_IMPACT_RADIUS * radius;
    ctx.save();

    // Inner breach boundary
    ctx.strokeStyle = 'rgba(51, 255, 136, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.stroke();

    // Station hexagon core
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
    blastRadius: number
  ): void {
    const { ctx } = this;
    const dist = Math.hypot(cursor.x, cursor.y);
    if (dist > 1.02) return;

    const px = cursor.x * radius;
    const py = cursor.y * radius;

    let previewR = SONAR_PING_RADIUS * radius;
    let color = CYAN_PULSE;
    if (ability === 'INTERCEPTOR') {
      previewR = blastRadius * radius;
      color = HOSTILE_CRIMSON;
    } else if (ability === 'LURE') {
      previewR = 0.45 * radius;
      color = PHOSPHOR_GREEN;
    }

    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(px, py, previewR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp center aim cross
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
