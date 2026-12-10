/**
 * @jest-environment node
 */
const {
  makePreferencesToken,
  readPreferencesToken,
  preferencesLink,
  unsubscribeHeaders,
  ALL_EMAILS_OFF,
} = require("./emailPreferences.js");

const ENV = { ...process.env };

beforeEach(() => {
  process.env.EMAIL_PREFERENCES_SECRET = "preferences-secret";
});

afterEach(() => {
  process.env = { ...ENV };
});

describe("email preferences tokens", () => {
  it("reads back the address of its token", () => {
    const token = makePreferencesToken("jane@example.com");
    expect(readPreferencesToken(token)).toBe("jane@example.com");
  });

  it("refuses a token for another address", () => {
    const [, signature] = makePreferencesToken("jane@example.com").split(".");
    const forged = `${Buffer.from("john@example.com").toString(
      "base64url",
    )}.${signature}`;
    expect(readPreferencesToken(forged)).toBeNull();
  });

  it("refuses a token signed with another secret", () => {
    const token = makePreferencesToken("jane@example.com");
    process.env.EMAIL_PREFERENCES_SECRET = "another-secret";
    expect(readPreferencesToken(token)).toBeNull();
  });

  it("refuses malformed tokens", () => {
    ["", "abc", "a.b.c", ".sig", "abc.", undefined, 42].forEach((token) =>
      expect(readPreferencesToken(token)).toBeNull(),
    );
  });

  it("falls back to AUTH_SECRET_KEY, and makes no token without a secret", () => {
    delete process.env.EMAIL_PREFERENCES_SECRET;
    process.env.AUTH_SECRET_KEY = "auth-secret";
    expect(makePreferencesToken("jane@example.com")).not.toBeNull();
    delete process.env.AUTH_SECRET_KEY;
    expect(makePreferencesToken("jane@example.com")).toBeNull();
    expect(preferencesLink("jane@example.com")).toBeNull();
    expect(unsubscribeHeaders("jane@example.com")).toEqual({});
  });

  it("links to the preferences page and the one-click unsubscribe", () => {
    const token = makePreferencesToken("jane@example.com");
    expect(preferencesLink("jane@example.com")).toBe(
      `https://kinkograph.com/email-preferences/${token}`,
    );
    expect(unsubscribeHeaders("jane@example.com")).toEqual({
      "List-Unsubscribe": `<https://kinkograph.com/emailsettings/unsubscribe/${token}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
  });

  it("turns every email off", () => {
    expect(ALL_EMAILS_OFF).toEqual({
      friendRequest: false,
      newFollower: false,
      moderation: false,
      followingUploads: false,
      digest: "never",
    });
  });
});
