import {
  contentFilterOf,
  parseSettings,
  passesContentFilter,
  readEmailSettings,
  readProfilSettings,
  sanitizeEmailSettings,
  sanitizeProfilSettings,
} from "./userSettings.js";

describe("parseSettings", () => {
  it.each([
    ['{"adult":"hide"}', { adult: "hide" }],
    [{ adult: "hide" }, { adult: "hide" }],
    ["not json", {}],
    ["[1]", {}],
    [null, {}],
  ])("%p -> %p", (value, expected) => {
    expect(parseSettings(value)).toEqual(expected);
  });
});

describe("sanitizeProfilSettings", () => {
  it("keeps only the known settings with a valid value", () => {
    expect(
      sanitizeProfilSettings({
        theme: "dark",
        adult: "everything",
        credit: "yes",
        stripMetadata: false,
        profileVisibility: "friends",
        isAdmin: true,
      }),
    ).toEqual({
      theme: "dark",
      stripMetadata: false,
      profileVisibility: "friends",
    });
  });

  it("cleans the muted tags: trimmed, no duplicates, no empty ones", () => {
    expect(
      sanitizeProfilSettings({ mutedTags: [" Rope ", "rope", "", 3, "Wax"] }),
    ).toEqual({ mutedTags: ["Rope", "Wax"] });
  });
});

describe("sanitizeEmailSettings", () => {
  it("keeps only the known emails", () => {
    expect(
      sanitizeEmailSettings(
        '{"digest":"weekly","newFollower":true,"spam":true}',
      ),
    ).toEqual({ digest: "weekly", newFollower: true });
  });
});

describe("defaults", () => {
  it("gives every setting not saved its default", () => {
    expect(readProfilSettings("{}")).toMatchObject({
      density: "comfortable",
      adult: "show",
      mutedTags: [],
      profileVisibility: "everyone",
      friendRequests: "everyone",
      defaultAdult: true,
      stripMetadata: true,
      credit: true,
    });
    expect(readProfilSettings("{}")).not.toHaveProperty("theme");
    expect(readEmailSettings(null)).toEqual({
      friendRequest: true,
      newFollower: false,
      moderation: true,
      followingUploads: false,
      favorited: "never",
      contactReply: true,
      collectionInvite: true,
      digest: "quarterly",
    });
  });

  it("keeps what was saved", () => {
    expect(readEmailSettings('{"digest":"never"}').digest).toBe("never");
  });
});

describe("content filter", () => {
  const filter = contentFilterOf({ adult: "hide", mutedTags: ["Rope"] });

  it.each([
    [{ adult_content: true, tags: '["Wax"]' }, false],
    [{ adult_content: false, tags: '["rope"]' }, false],
    [{ adult_content: null, tags: '["Wax"]' }, true],
  ])("%p passes: %p", (picture, expected) => {
    expect(passesContentFilter(picture, filter)).toBe(expected);
  });

  it("lets everything pass without a filter (guests)", () => {
    expect(passesContentFilter({ adult_content: true }, null)).toBe(true);
  });

  it("blurring is not hiding", () => {
    expect(contentFilterOf({ adult: "blur" }).hideAdult).toBe(false);
  });
});
