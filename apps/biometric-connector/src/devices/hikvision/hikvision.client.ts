import { parseHikvisionAcsEvents, type HikvisionAcsEventItem } from './hikvision.parser';

export interface HikvisionDeviceConfig {
  id: number;
  protocol: 'http' | 'https';
  ipAddress: string;
  port: number;
  username: string;
  password: string;
}

export class HikvisionClient {
  constructor(private readonly cfg: HikvisionDeviceConfig) {}

  private baseUrl(): string {
    return `${this.cfg.protocol}://${this.cfg.ipAddress}:${this.cfg.port}`;
  }

  private authHeader(): string {
    const token = Buffer.from(`${this.cfg.username}:${this.cfg.password}`).toString('base64');
    return `Basic ${token}`;
  }

  async checkDeviceInfo(): Promise<{ ok: boolean; raw?: string; error?: string }> {
    try {
      const res = await fetch(`${this.baseUrl()}/ISAPI/System/deviceInfo`, {
        method: 'GET',
        headers: { Authorization: this.authHeader() },
        signal: AbortSignal.timeout(5000),
      });
      const text = await res.text();
      return { ok: res.ok, raw: text.slice(0, 500) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async fetchAttendanceEvents(startTimeIso: string, endTimeIso: string) {
    const body = {
      AcsEventCond: {
        searchID: `df_${Date.now()}`,
        searchResultPosition: 0,
        maxResults: 100,
        major: 5, // Access Control Events
        minor: 0, // All minor events (face=75, card=1, fingerprint=38)
        startTime: startTimeIso,
        endTime: endTimeIso,
      },
    };

    const res = await fetch(`${this.baseUrl()}/ISAPI/AccessControl/AcsEvent?format=json`, {
      method: 'POST',
      headers: {
        Authorization: this.authHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      throw new Error(`Hikvision ISAPI error: HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      AcsEvent?: { InfoList?: HikvisionAcsEventItem[] };
    };
    const list = json?.AcsEvent?.InfoList ?? [];
    return parseHikvisionAcsEvents(list);
  }
}
