import { CAMPAIGNS, campaignIsReleased, type CampaignDef, type CampaignId } from './defs/campaigns';
import { OPEN_ALL_MISSIONS } from '../core/release';

export interface CampaignProgress {
  version: 2;
  completed: Record<string, string[]>;
}

const EMPTY: CampaignProgress = { version: 2, completed: {} };

/**
 * The 0.1.0 build stored a single number: how many missions of its linear nine-mission path were
 * completed. Keep that order here so a returning player keeps the campaigns those missions belong to.
 */
const LEGACY_MISSION_ORDER = [
  'm1_caral',
  'm2_chavin',
  'm3_moche_recuay',
  'm4_wari',
  'm5_yahuar_pampa',
  'm6_chimu_inca',
  'm7_tupac_amaru',
  'm8_independencia',
  'm9_guerra_pacifico',
] as const;

function validCompleted(value: unknown): value is Record<string, string[]> {
  if (!value || typeof value !== 'object') return false;
  return Object.values(value as Record<string, unknown>).every(
    (list) => Array.isArray(list) && list.every((id) => typeof id === 'string'),
  );
}

/** Parse the stored progress, including the legacy numeric campaign index. */
export function parseCampaignProgress(raw: string | null): CampaignProgress {
  if (!raw) return { ...EMPTY, completed: {} };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const record = parsed as Record<string, unknown>;
      if (record.version === 2 && validCompleted(record.completed)) {
        return { version: 2, completed: record.completed };
      }
    }
  } catch {
    // legacy value is a plain number
  }
  const legacyText = raw.trim();
  if (!/^\d+$/.test(legacyText)) return { ...EMPTY, completed: {} };
  const legacy = Number.parseInt(legacyText, 10);
  if (!Number.isFinite(legacy) || legacy < 1) return { ...EMPTY, completed: {} };
  const done = new Set<string>(LEGACY_MISSION_ORDER.slice(0, legacy));
  const completed: Record<string, string[]> = {};
  for (const campaign of CAMPAIGNS) {
    const ids = campaign.releasedMissionIds.filter((id) => done.has(id));
    if (ids.length) completed[campaign.id] = ids;
  }
  return { version: 2, completed };
}

export function completedMissions(progress: CampaignProgress, campaignId: CampaignId): string[] {
  return progress.completed[campaignId] ?? [];
}

export function markMissionComplete(
  progress: CampaignProgress,
  campaignId: CampaignId,
  missionId: string,
): CampaignProgress {
  const current = completedMissions(progress, campaignId);
  if (current.includes(missionId)) return progress;
  return {
    version: 2,
    completed: { ...progress.completed, [campaignId]: [...current, missionId] },
  };
}

/** One playable mission on the series path, in play order. */
export interface SeriesMission {
  readonly campaignId: CampaignId;
  readonly missionId: string;
}

/** Every released mission of the series in play order: campaign by campaign, mission by mission. */
export function seriesMissions(): SeriesMission[] {
  return CAMPAIGNS.filter(campaignIsReleased).flatMap((c) =>
    c.releasedMissionIds.map((missionId) => ({ campaignId: c.id, missionId })),
  );
}

export function isMissionCompleted(progress: CampaignProgress, missionId: string): boolean {
  return Object.values(progress.completed).some((list) => list.includes(missionId));
}

/** Whether a mission is open, and which mission opens it when it is not. */
export interface MissionGate {
  open: boolean;
  requires: string | null;
}

/**
 * The gate for a released mission. `openAll` is the temporary release switch (`OPEN_ALL_MISSIONS`);
 * with it off, a campaign opens on its first released mission and each later one opens once the
 * previous is completed. A completed mission always stays open to replay.
 */
export function missionGate(progress: CampaignProgress, missionId: string, openAll = OPEN_ALL_MISSIONS): MissionGate {
  const path = seriesMissions();
  const index = path.findIndex((m) => m.missionId === missionId);
  if (index < 0) return { open: false, requires: null };
  if (openAll || isMissionCompleted(progress, missionId) || isCampaignOpening(missionId)) {
    return { open: true, requires: null };
  }
  const requires = path[index - 1]?.missionId ?? null;
  if (requires && isMissionCompleted(progress, requires)) return { open: true, requires: null };
  return { open: false, requires };
}

/** Whether this is the first released mission of its campaign, which opens the chapter. */
function isCampaignOpening(missionId: string): boolean {
  return CAMPAIGNS.some((campaign) => campaign.releasedMissionIds[0] === missionId);
}

/** The first unfinished mission on the series path, or null once the whole path is done. */
export function nextSeriesMission(progress: CampaignProgress): SeriesMission | null {
  return seriesMissions().find((m) => !isMissionCompleted(progress, m.missionId)) ?? null;
}

/** A campaign is finished once its last mission is won: its closing scenes can be told. */
export function isCampaignFinished(progress: CampaignProgress, campaign: CampaignDef): boolean {
  const last = campaign.releasedMissionIds.at(-1);
  return last !== undefined && isMissionCompleted(progress, last);
}
