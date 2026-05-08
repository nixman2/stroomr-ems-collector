export type CollectorJobType =
  | 'homewizard_p1'
  | 'homewizard_p1_batteries'
  | 'homewizard_plug_in_battery'
  | 'solaredge_site';
// Keep this union aligned with integrations/*.yaml via npm run build:registry.

export interface CollectorJobConfig {
  /** Stable id from EMS (DB id as string) */
  id: string;
  type: CollectorJobType;
  instanceId: string;
  baseUrl: string;
  bearerToken?: string;
  username?: string;
  password?: string;
  apiKey?: string;
  pollIntervalMs: number;
  tlsInsecure?: boolean;
  /** For homewizard_p1_batteries only; default /api/batteries */
  batteriesPath?: string;
  /** For solaredge_site: SolarEdge monitoring site id (from portal URL or /sites/list) */
  remoteSiteId?: string;
}
