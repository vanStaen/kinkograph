/**
 * The tags telling the number and gender of the participants of a picture.
 * Every tagged picture has exactly one of them, picked apart from the
 * other tags (see ParticipantsPicker).
 */
export const PARTICIPANT_TAGS = [
  "MF",
  "MFF",
  "MMF",
  "MMMF",
  "FF",
  "FFF",
  "FFF+",
  "M",
  "F",
] as const;

const BY_LOWER = new Map<string, string>(
  PARTICIPANT_TAGS.map((tag) => [tag.toLowerCase(), tag]),
);

export const isParticipantTag = (tag: string): boolean =>
  BY_LOWER.has(`${tag ?? ""}`.trim().toLowerCase());

/** The participants tag of these tags (its usual spelling), or null */
export const participantOf = (tags: string[]): string | null => {
  const found = tags.find(isParticipantTag);
  return found ? (BY_LOWER.get(found.trim().toLowerCase()) ?? null) : null;
};

/** The tags but the participants ones */
export const withoutParticipants = (tags: string[]): string[] =>
  tags.filter((tag) => !isParticipantTag(tag));

/** The tags with `participant` as their only participants tag, first */
export const withParticipant = (
  tags: string[],
  participant: string | null,
): string[] =>
  participant
    ? [participant, ...withoutParticipants(tags)]
    : withoutParticipants(tags);

/** Whether these tags have exactly one participants tag */
export const hasOneParticipant = (tags: string[]): boolean =>
  tags.filter(isParticipantTag).length === 1;
