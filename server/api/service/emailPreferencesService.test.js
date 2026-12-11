/**
 * @jest-environment node
 */
jest.mock("../../models/User.js", () => ({
  User: { findOne: jest.fn(), update: jest.fn() },
}));

const { User } = require("../../models/User.js");
const { makePreferencesToken } = require("../../lib/emailPreferences.js");
const {
  emailPreferencesService,
  EmailPreferencesError,
} = require("./emailPreferencesService.js");

const ENV = { ...process.env };
let token;

beforeEach(() => {
  process.env.AUTH_SECRET_KEY = "preferences-secret";
  token = makePreferencesToken("jane@example.com");
  User.findOne.mockReset().mockResolvedValue({
    id: 7,
    username: "jane",
    email: "jane@example.com",
    emailSettings: JSON.stringify({ newFollower: true, digest: "weekly" }),
  });
  User.update.mockReset().mockResolvedValue([1]);
});

afterEach(() => {
  process.env = { ...ENV };
});

const savedSettings = () =>
  JSON.parse(User.update.mock.calls[0][0].emailSettings);

describe("emailPreferencesService", () => {
  it("gives the settings of the account of the address", async () => {
    await expect(emailPreferencesService.get(token)).resolves.toEqual({
      email: "jane@example.com",
      username: "jane",
      settings: {
        friendRequest: true,
        newFollower: true,
        moderation: true,
        followingUploads: false,
        favorited: "never",
        contactReply: true,
        collectionInvite: true,
        digest: "weekly",
      },
    });
    expect(User.findOne.mock.calls[0][0].where).toEqual({
      email: "jane@example.com",
    });
  });

  it("refuses an invalid token (403) without reading any account", async () => {
    const error = await emailPreferencesService
      .get("forged.token")
      .catch((err) => err);
    expect(error).toBeInstanceOf(EmailPreferencesError);
    expect(error.status).toBe(403);
    expect(User.findOne).not.toHaveBeenCalled();
  });

  it("answers 404 when no account uses the address anymore", async () => {
    User.findOne.mockResolvedValue(null);
    await expect(emailPreferencesService.get(token)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("saves the valid changes on top of the saved settings", async () => {
    const result = await emailPreferencesService.update(token, {
      digest: "never",
      moderation: "yes",
      unknown: true,
    });
    expect(User.update.mock.calls[0][1]).toEqual({ where: { id: 7 } });
    expect(savedSettings()).toEqual({ newFollower: true, digest: "never" });
    expect(result.settings.digest).toBe("never");
    expect(result.settings.moderation).toBe(true);
  });

  it("unsubscribes from every email", async () => {
    const result = await emailPreferencesService.unsubscribeAll(token);
    expect(savedSettings()).toEqual({
      friendRequest: false,
      newFollower: false,
      moderation: false,
      followingUploads: false,
      favorited: "never",
      contactReply: false,
      collectionInvite: false,
      digest: "never",
    });
    expect(result.settings.friendRequest).toBe(false);
  });
});
