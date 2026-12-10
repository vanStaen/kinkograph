/**
 * @jest-environment node
 */
jest.mock("uuid", () => ({ v4: () => "uuid" }));
jest.mock("../helpers/loadEnv.js", () => ({}));
jest.mock("../models/User.js", () => ({
  User: { findAll: jest.fn(), update: jest.fn() },
}));
jest.mock("../models/Picture.js", () => ({ Picture: { count: jest.fn() } }));
jest.mock("../helpers/createFingerPrintImage.js", () => ({}));
jest.mock("../helpers/S3/deleteFileFromS3.js", () => ({}));
jest.mock("../api/service/mailService.js", () => ({
  mailService: { send: jest.fn(async () => true) },
}));

const { User } = require("../models/User.js");
const { Picture } = require("../models/Picture.js");
const { mailService } = require("../api/service/mailService.js");
const { isDigestDue, runDigest } = require("./digest.js");

const NOW = new Date("2026-12-10T12:00:00.000Z");
const daysAgo = (days) => new Date(NOW.getTime() - days * 24 * 3600 * 1000);

const user = (extra = {}) => ({
  id: 3,
  username: "jane",
  email: "jane@example.com",
  emailSettings: "{}",
  profilSettings: "{}",
  last_login: daysAgo(100),
  last_digest_at: null,
  createdAt: daysAgo(400),
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  User.update.mockResolvedValue([1]);
  Picture.count.mockResolvedValue(12);
});

describe("isDigestDue", () => {
  it.each([
    ["quarterly (default), last visit 100 days ago", {}, true],
    ["quarterly, last visit 30 days ago", { last_login: daysAgo(30) }, false],
    [
      "weekly, last visit 10 days ago",
      { emailSettings: '{"digest":"weekly"}', last_login: daysAgo(10) },
      true,
    ],
    [
      "weekly, sent 3 days ago",
      {
        emailSettings: '{"digest":"weekly"}',
        last_login: daysAgo(10),
        last_digest_at: daysAgo(3),
      },
      false,
    ],
    ["never", { emailSettings: '{"digest":"never"}' }, false],
  ])("%s: %p", (_, extra, expected) => {
    expect(isDigestDue(user(extra), NOW)).toBe(expected);
  });
});

describe("runDigest", () => {
  it("sends the summary with the number of new pictures, once", async () => {
    User.findAll.mockResolvedValue([user()]);
    await expect(runDigest(NOW)).resolves.toBe(1);
    expect(mailService.send).toHaveBeenCalledWith(
      "jane@example.com",
      "digest",
      expect.objectContaining({ count: "12" }),
    );
    expect(User.update).toHaveBeenCalledWith(
      { last_digest_at: NOW },
      expect.anything(),
    );
  });

  it("sends nothing without new pictures", async () => {
    User.findAll.mockResolvedValue([user()]);
    Picture.count.mockResolvedValue(0);
    await expect(runDigest(NOW)).resolves.toBe(0);
    expect(mailService.send).not.toHaveBeenCalled();
  });

  it("sends nothing when another server claimed it first", async () => {
    User.findAll.mockResolvedValue([user()]);
    User.update.mockResolvedValue([0]);
    await expect(runDigest(NOW)).resolves.toBe(0);
    expect(mailService.send).not.toHaveBeenCalled();
  });

  it("tries again later when the email could not be sent", async () => {
    User.findAll.mockResolvedValue([user()]);
    mailService.send.mockResolvedValueOnce(false);
    await runDigest(NOW);
    expect(User.update).toHaveBeenLastCalledWith(
      { last_digest_at: null },
      { where: { id: 3 } },
    );
  });
});
