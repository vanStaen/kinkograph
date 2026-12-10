// The tags telling the number and gender of the participants of a picture
// (same list as src/helpers/participants.ts): a picture has exactly one.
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
];

const LOWER = new Set(PARTICIPANT_TAGS.map((tag) => tag.toLowerCase()));

export const isParticipantTag = (tag) =>
  typeof tag === "string" && LOWER.has(tag.trim().toLowerCase());

/** How many participants tags are in these tags */
export const countParticipantTags = (tags) =>
  tags.filter(isParticipantTag).length;
