/**
 * @jest-environment node
 */
import {
  PARTICIPANT_TAGS,
  countParticipantTags,
  isParticipantTag,
} from "./participants.js";

describe("participants tags", () => {
  it("knows the participants tags, case ignored", () => {
    expect(PARTICIPANT_TAGS).toContain("FFF+");
    expect(isParticipantTag(" mmf ")).toBe(true);
    expect(isParticipantTag("Rope")).toBe(false);
    expect(isParticipantTag(null)).toBe(false);
  });

  it("counts them", () => {
    expect(countParticipantTags(["MF", "Rope", "ff"])).toBe(2);
  });
});
