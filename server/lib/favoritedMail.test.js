/**
 * @jest-environment node
 */
jest.mock("uuid", () => ({ v4: () => "uuid" }));
jest.mock("../helpers/loadEnv.js", () => ({}));
jest.mock("../models/User.js", () => ({
  User: { findAll: jest.fn(), update: jest.fn() },
}));
jest.mock("../models/Picture.js", () => ({
  Picture: { findAll: jest.fn() },
}));
jest.mock("../models/FavoriteEvent.js", () => ({
  FavoriteEvent: { count: jest.fn() },
}));
jest.mock("../api/service/mailService.js", () => ({
  mailService: { send: jest.fn(async () => true) },
}));
jest.mock("../api/service/notificationService.js", () => ({
  favoritedSummary: (count) => `${count} favorited`,
}));

const { Op } = require("sequelize");
const { User } = require("../models/User.js");
const { Picture } = require("../models/Picture.js");
const { FavoriteEvent } = require("../models/FavoriteEvent.js");
const { mailService } = require("../api/service/mailService.js");
const { isFavoritedMailDue, runFavoritedMails } = require("./favoritedMail.js");

const NOW = new Date("2026-12-10T12:00:00.000Z");
const hoursAgo = (hours) => new Date(NOW.getTime() - hours * 3600 * 1000);

const user = (extra = {}) => ({
  id: 3,
  username: "jane",
  email: "jane@example.com",
  emailSettings: '{"favorited":"daily"}',
  last_favorited_mail_at: null,
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  User.update.mockResolvedValue([1]);
  Picture.findAll.mockResolvedValue([{ id: 10 }, { id: 11 }]);
  FavoriteEvent.count.mockResolvedValue(4);
});

describe("isFavoritedMailDue", () => {
  it.each([
    ["daily, never sent", {}, true],
    [
      "daily, sent 25 hours ago",
      { last_favorited_mail_at: hoursAgo(25) },
      true,
    ],
    ["daily, sent 3 hours ago", { last_favorited_mail_at: hoursAgo(3) }, false],
    ["at once", { emailSettings: '{"favorited":"instant"}' }, false],
    ["never (default)", { emailSettings: "{}" }, false],
  ])("%s: %p", (_, extra, due) => {
    expect(isFavoritedMailDue(user(extra), NOW)).toBe(due);
  });
});

describe("runFavoritedMails", () => {
  it("sends how many times pictures were favorited by others since the last email", async () => {
    const last = hoursAgo(30);
    User.findAll.mockResolvedValue([user({ last_favorited_mail_at: last })]);
    expect(await runFavoritedMails(NOW)).toBe(1);
    const { where } = FavoriteEvent.count.mock.calls[0][0];
    expect(where.createdAt[Op.gt]).toBe(last);
    expect(mailService.send).toHaveBeenCalledWith(
      "jane@example.com",
      "picturesFavorited",
      expect.objectContaining({ summary: "4 favorited" }),
    );
    expect(User.update.mock.calls[0][0]).toEqual({
      last_favorited_mail_at: NOW,
    });
  });

  it("sends nothing when nothing was favorited", async () => {
    FavoriteEvent.count.mockResolvedValue(0);
    User.findAll.mockResolvedValue([user()]);
    expect(await runFavoritedMails(NOW)).toBe(0);
    expect(mailService.send).not.toHaveBeenCalled();
    expect(User.update).not.toHaveBeenCalled();
  });

  it("sends nothing to a user without online pictures", async () => {
    Picture.findAll.mockResolvedValue([]);
    User.findAll.mockResolvedValue([user()]);
    expect(await runFavoritedMails(NOW)).toBe(0);
    expect(FavoriteEvent.count).not.toHaveBeenCalled();
  });

  it("gives the email back to the next check when it could not be sent", async () => {
    mailService.send.mockResolvedValueOnce(false);
    User.findAll.mockResolvedValue([user()]);
    expect(await runFavoritedMails(NOW)).toBe(0);
    expect(User.update).toHaveBeenLastCalledWith(
      { last_favorited_mail_at: null },
      { where: { id: 3 } },
    );
  });
});
