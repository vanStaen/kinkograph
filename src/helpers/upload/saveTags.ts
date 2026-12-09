import { capitalizeFirstLetter } from "../capitalizeFirstLetter";
import { postTag } from "../../store/calls/postTag";
import { patchPicture } from "../../store/calls/patchPicture";

/**
 * Cleans a list of tags typed by the moderator: trimmed, first letter
 * capitalized (as stored in the db), without empty or duplicate tags.
 */
export const normalizeTags = (tags: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  tags.forEach((rawTag) => {
    const tag = capitalizeFirstLetter(`${rawTag ?? ""}`.trim());
    if (tag && !seen.has(tag.toLowerCase())) {
      seen.add(tag.toLowerCase());
      result.push(tag);
    }
  });
  return result;
};

/** Tags of a picture, stored as a JSON array in a string column. */
export const parsePictureTags = (tags: unknown): string[] => {
  if (typeof tags !== "string") {
    return [];
  }
  try {
    const parsed = JSON.parse(tags);
    return Array.isArray(parsed)
      ? parsed.filter((tag) => typeof tag === "string")
      : [];
  } catch {
    return [];
  }
};

/**
 * Adds to the tag table the tags it does not know yet. `knownTags` are the
 * tags already in the table; the ones created are added to it.
 */
export const createMissingTags = async (
  tags: string[],
  knownTags: Set<string>,
): Promise<void> => {
  const newTags = tags.filter((tag) => !knownTags.has(tag.toLowerCase()));
  await Promise.all(newTags.map((tag) => postTag(tag)));
  newTags.forEach((tag) => knownTags.add(tag.toLowerCase()));
};

/**
 * Saves the tags of a picture (which takes it out of the moderation queue),
 * creating first the tags the db does not know yet.
 */
export const savePictureTags = async (
  pictureId: number,
  tags: string[],
  knownTags: Set<string>,
): Promise<string[]> => {
  const cleaned = normalizeTags(tags);
  if (cleaned.length === 0) {
    throw new Error("A picture needs at least one tag");
  }
  await createMissingTags(cleaned, knownTags);
  await patchPicture(cleaned, pictureId);
  return cleaned;
};
