import {
  hasOneParticipant,
  isParticipantTag,
  participantOf,
  withParticipant,
  withoutParticipants,
} from "../../helpers/participants";

describe("participants tags", () => {
  it("recognizes them, case ignored", () => {
    expect(isParticipantTag("fff+")).toBe(true);
    expect(isParticipantTag("Rope")).toBe(false);
  });

  it("finds the participants tag, in its usual spelling", () => {
    expect(participantOf(["Rope", "mmf"])).toBe("MMF");
    expect(participantOf(["Rope"])).toBeNull();
  });

  it("replaces the participants tag, put first", () => {
    expect(withParticipant(["Rope", "MF", "FF"], "M")).toEqual(["M", "Rope"]);
    expect(withParticipant(["Rope", "MF"], null)).toEqual(["Rope"]);
    expect(withoutParticipants(["F", "Rope"])).toEqual(["Rope"]);
  });

  it("needs exactly one", () => {
    expect(hasOneParticipant(["MF", "Rope"])).toBe(true);
    expect(hasOneParticipant(["Rope"])).toBe(false);
    expect(hasOneParticipant(["MF", "FF"])).toBe(false);
  });
});
