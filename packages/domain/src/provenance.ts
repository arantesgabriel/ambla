export const SOURCE_TYPES = ["USER", "OFFICIAL_PROVIDER", "THIRD_PARTY", "AMBLA_DERIVED"] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const EVIDENCE_LEVELS = [
  "USER_CONFIRMED",
  "TRUSTED_SOURCE",
  "ESTIMATED",
  "UNVERIFIED",
] as const;
export type EvidenceLevel = (typeof EVIDENCE_LEVELS)[number];

export const EVIDENCE_LABELS: Record<EvidenceLevel, string> = {
  ESTIMATED: "Estimated",
  TRUSTED_SOURCE: "Source-based",
  UNVERIFIED: "Unverified",
  USER_CONFIRMED: "Confirmed by you",
};

export interface SourceReference {
  readonly isOfficial?: boolean;
  readonly observedAt: Date;
  readonly provider: string;
  readonly sourceType: SourceType;
  readonly externalId?: string;
  readonly url?: string;
}

export function createSourceReference(input: {
  isOfficial?: boolean;
  observedAt: Date;
  provider: string;
  sourceType: SourceType;
  externalId?: string;
  url?: string;
}): SourceReference {
  return {
    observedAt: input.observedAt,
    provider: input.provider,
    sourceType: input.sourceType,
    ...(input.isOfficial === undefined ? {} : { isOfficial: input.isOfficial }),
    ...(input.externalId === undefined ? {} : { externalId: input.externalId }),
    ...(input.url === undefined ? {} : { url: input.url }),
  };
}

export function evidenceLabel(level: EvidenceLevel, live = true): string {
  if (!live && (level === "ESTIMATED" || level === "TRUSTED_SOURCE")) {
    return "Saved estimate";
  }
  return EVIDENCE_LABELS[level];
}
