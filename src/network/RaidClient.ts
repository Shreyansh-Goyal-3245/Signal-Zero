import type {
  AbilityMode,
  IncomingRaidAlert,
  RaidOutcomeReport,
  RaidStateSnapshot,
  SpecialAbilityId,
  UpgradeLevels,
  WifiPeerStation,
} from '../types/game';

export interface RaidClientCallbacks {
  onConnectionChange: (connected: boolean, wifiNetworkTag: string, sectorFreq: string) => void;
  onPeersUpdate: (peers: WifiPeerStation[], wifiNetworkTag: string, sectorFreq: string) => void;
  onRaidStarted: (state: RaidStateSnapshot) => void;
  onIncomingRaid: (alert: IncomingRaidAlert, state: RaidStateSnapshot) => void;
  onRaidState: (state: RaidStateSnapshot) => void;
  onRaidEnded: (report: RaidOutcomeReport) => void;
  onRaidError: (message: string) => void;
}

export class RaidClient {
  private ws: WebSocket | null = null;
  private callbacks: RaidClientCallbacks;
  private reconnectTimer: number | null = null;
  private disposed = false;
  private lastSyncPayload: Record<string, unknown> | null = null;

  constructor(callbacks: RaidClientCallbacks) {
    this.callbacks = callbacks;
    this.connect();
  }

  public dispose(): void {
    this.disposed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  public syncStation(payload: {
    callsign: string;
    sectorFreq: string;
    upgrades: UpgradeLevels;
    unlockedTools: AbilityMode[];
    unlockedSpecials: SpecialAbilityId[];
    salvageCredits: number;
    inWatch: boolean;
    pgUserId?: string | null;
    pgDisplayName?: string | null;
    pgAvatarUrl?: string | null;
  }): void {
    this.lastSyncPayload = {
      type: 'station:sync',
      ...payload,
      pgUserId: payload.pgUserId ?? null,
      pgDisplayName: payload.pgDisplayName ?? null,
      pgAvatarUrl: payload.pgAvatarUrl ?? null,
    };
    this.send(this.lastSyncPayload);
  }

  public launchRaid(targetStationId: string): void {
    this.send({ type: 'raid:launch', targetStationId });
  }

  public acceptRaid(): void {
    this.send({ type: 'raid:accept' });
  }

  public retreatRaid(): void {
    this.send({ type: 'raid:retreat' });
  }

  public sendMove(dx: number, dy: number): void {
    this.send({ type: 'raid:move', dx, dy });
  }

  public sendAction(kind: string, x = 0, y = 0): void {
    this.send({ type: 'raid:action', kind, x, y });
  }

  private send(data: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  private connect(): void {
    if (this.disposed || typeof window === 'undefined') return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    // Production (Cloudflare Pages, static only) talks to the Worker +
    // Durable Object raid hub; local dev talks to the Node `server.ts` hub
    // on the same origin. VITE_RAID_WS_URL overrides both.
    const configuredUrl = import.meta.env.VITE_RAID_WS_URL as string | undefined;
    const url =
      configuredUrl ||
      (isLocal
        ? `${protocol}//${window.location.host}/ws`
        : 'wss://signal-zero-raid.shreyansh-goyal-3245.workers.dev/ws');

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        if (this.lastSyncPayload) {
          this.send(this.lastSyncPayload);
        }
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }
        const type = msg.type;
        if (type === 'welcome') {
          this.callbacks.onConnectionChange(
            true,
            String(msg.wifiNetworkTag || 'LAN-LOCAL'),
            String(msg.sectorFreq || 'AUTO')
          );
        } else if (type === 'peers:update') {
          this.callbacks.onPeersUpdate(
            (msg.peers as WifiPeerStation[]) || [],
            String(msg.wifiNetworkTag || 'LAN-LOCAL'),
            String(msg.sectorFreq || 'AUTO')
          );
        } else if (type === 'raid:started') {
          this.callbacks.onRaidStarted(msg.state as RaidStateSnapshot);
        } else if (type === 'raid:incoming') {
          this.callbacks.onIncomingRaid(
            msg.alert as IncomingRaidAlert,
            msg.state as RaidStateSnapshot
          );
        } else if (type === 'raid:state') {
          this.callbacks.onRaidState(msg.state as RaidStateSnapshot);
        } else if (type === 'raid:ended') {
          this.callbacks.onRaidEnded(msg.report as RaidOutcomeReport);
        } else if (type === 'raid:error') {
          this.callbacks.onRaidError(String(msg.message || 'Raid error'));
        }
      };

      ws.onclose = () => {
        this.ws = null;
        this.callbacks.onConnectionChange(false, 'OFFLINE', 'AUTO');
        if (!this.disposed) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 2500);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      this.callbacks.onConnectionChange(false, 'OFFLINE', 'AUTO');
    }
  }
}
