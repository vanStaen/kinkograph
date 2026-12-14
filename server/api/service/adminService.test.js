/**
 * @jest-environment node
 */
// uuid v14 is ESM only (sequelize loads it)
jest.mock("uuid", () => ({ v1: () => "uuid", v4: () => "uuid" }));
const model = () => ({
  update: jest.fn(),
  findByPk: jest.fn(),
  findAll: jest.fn(),
  destroy: jest.fn(),
});
jest.mock("../../models/User.js", () => ({ User: model() }));
jest.mock("../../models/Picture.js", () => ({ Picture: model() }));
jest.mock("../../models/Tag.js", () => ({ Tag: model() }));
jest.mock("../../models/Collection.js", () => ({ Collection: model() }));
jest.mock("../../helpers/S3/deleteFileFromS3.js", () => ({
  deleteFileFromS3: jest.fn(),
}));
// Records the calls made inside the transaction
const mockTransaction = { calls: [] };
jest.mock("../../helpers/sequelizedb.js", () => ({
  sequelize: {
    sequelize: {
      transaction: jest.fn(async (run) => {
        mockTransaction.open = true;
        try {
          return await run("tx");
        } finally {
          mockTransaction.open = false;
        }
      }),
      fn: jest.fn((name, ...args) => ({ fn: name, args })),
      col: jest.fn((name) => ({ col: name })),
    },
  },
}));

const { Op } = require("sequelize");
const { User } = require("../../models/User.js");
const { Picture } = require("../../models/Picture.js");
const { Tag } = require("../../models/Tag.js");
const { Collection } = require("../../models/Collection.js");
const { deleteFileFromS3 } = require("../../helpers/S3/deleteFileFromS3.js");
const { sequelize } = require("../../helpers/sequelizedb.js");
const { adminService, AdminError, ownAvatarKey } = require("./adminService.js");

const ADMIN_ID = 1;

beforeEach(() => {
  [User, Picture, Tag, Collection].forEach((m) =>
    Object.values(m).forEach((f) => f.mockReset()),
  );
  deleteFileFromS3.mockReset();
  sequelize.sequelize.transaction.mockClear();
  mockTransaction.calls = [];
});

describe("adminService.setArchived", () => {
  it("archives a user", async () => {
    User.findByPk.mockResolvedValue({ id: 5, is_admin: false });
    User.update.mockResolvedValue([1]);
    await expect(adminService.setArchived(ADMIN_ID, 5, true)).resolves.toEqual({
      id: 5,
      archived: true,
    });
    expect(User.update).toHaveBeenCalledWith(
      { archived: true, selfArchived: false, archivedAt: expect.any(Date) },
      { where: { id: 5 } },
    );
    const { archivedAt } = User.update.mock.calls[0][0];
    expect(Date.now() - archivedAt.getTime()).toBeLessThan(5000);
  });

  it("keeps the archive date when archiving an archived account again", async () => {
    User.findByPk.mockResolvedValue({ id: 5, is_admin: false, archived: true });
    await adminService.setArchived(ADMIN_ID, 5, true);
    expect(User.update).toHaveBeenCalledWith(
      { archived: true, selfArchived: false },
      { where: { id: 5 } },
    );
  });

  it("restores a user, and clears the archive date", async () => {
    User.findByPk.mockResolvedValue({ id: 5, is_admin: false, archived: true });
    await adminService.setArchived(ADMIN_ID, 5, false);
    expect(User.update).toHaveBeenCalledWith(
      { archived: false, selfArchived: false, archivedAt: null },
      { where: { id: 5 } },
    );
  });

  it("refuses to archive the admin's own account", async () => {
    await expect(
      adminService.setArchived(ADMIN_ID, ADMIN_ID, true),
    ).rejects.toMatchObject({ status: 403 });
    expect(User.update).not.toHaveBeenCalled();
  });

  it("refuses to archive another admin", async () => {
    User.findByPk.mockResolvedValue({ id: 2, is_admin: true });
    await expect(adminService.setArchived(ADMIN_ID, 2, true)).rejects.toThrow(
      "An admin account can't be archived",
    );
    expect(User.update).not.toHaveBeenCalled();
  });

  it.each([
    [NaN, true],
    [-3, true],
    [1.5, true],
    [5, "yes"],
    [5, undefined],
  ])("rejects invalid input (%p, %p)", async (id, archived) => {
    await expect(
      adminService.setArchived(ADMIN_ID, id, archived),
    ).rejects.toBeInstanceOf(AdminError);
    expect(User.update).not.toHaveBeenCalled();
  });

  it("answers 404 for an unknown user", async () => {
    User.findByPk.mockResolvedValue(null);
    await expect(
      adminService.setArchived(ADMIN_ID, 999, true),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe("adminService.deleteUser", () => {
  const archivedUser = {
    id: 4,
    username: "dora",
    avatar: "4/avatar.png",
    cover: "4/cover.jpg",
    archived: true,
    is_admin: false,
  };

  const recordInTransaction = (name) => (args) => {
    mockTransaction.calls.push({ name, open: mockTransaction.open, args });
    return name === "Collection.destroy" ? 2 : [1];
  };

  beforeEach(() => {
    Collection.destroy.mockImplementation(
      recordInTransaction("Collection.destroy"),
    );
    Collection.update.mockImplementation((values, options) =>
      recordInTransaction("Collection.update")({ values, options }),
    );
    User.destroy.mockImplementation(recordInTransaction("User.destroy"));
  });

  it("deletes the user and everything of theirs in one transaction", async () => {
    User.findByPk.mockResolvedValue(archivedUser);
    await expect(adminService.deleteUser(ADMIN_ID, 4)).resolves.toEqual({
      id: 4,
      deleted: true,
      collections: 2,
      files: 2,
    });

    expect(sequelize.sequelize.transaction).toHaveBeenCalledTimes(1);
    expect(mockTransaction.calls.map((c) => c.name)).toEqual([
      "Collection.destroy",
      "Collection.update",
      "User.destroy",
    ]);
    expect(mockTransaction.calls.every((c) => c.open)).toBe(true);
    expect(Collection.destroy).toHaveBeenCalledWith({
      where: { userId: 4 },
      transaction: "tx",
    });
    // Their id leaves the collections shared with them
    const removal = mockTransaction.calls[1].args;
    expect(removal.values.sharedWith).toEqual({
      fn: "array_remove",
      args: [{ col: "sharedWith" }, 4],
    });
    expect(removal.options).toEqual({
      where: { sharedWith: { [Op.contains]: [4] } },
      transaction: "tx",
    });
    expect(User.destroy).toHaveBeenCalledWith({
      where: { id: 4 },
      transaction: "tx",
    });
    // The avatar goes after the transaction
    expect(deleteFileFromS3).toHaveBeenCalledWith("4/avatar.png", "users");
    expect(deleteFileFromS3).toHaveBeenCalledWith("4/cover.jpg", "users");
  });

  it("deletes no file when the transaction fails", async () => {
    User.findByPk.mockResolvedValue(archivedUser);
    User.destroy.mockRejectedValue(new Error("db down"));
    await expect(adminService.deleteUser(ADMIN_ID, 4)).rejects.toThrow(
      "db down",
    );
    expect(deleteFileFromS3).not.toHaveBeenCalled();
  });

  it("keeps the deletion when the file can't be removed", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    User.findByPk.mockResolvedValue(archivedUser);
    deleteFileFromS3.mockRejectedValue(new Error("s3 down"));
    await expect(adminService.deleteUser(ADMIN_ID, 4)).resolves.toMatchObject({
      deleted: true,
      files: 0,
    });
    console.error.mockRestore();
  });

  it("never deletes a file that is not the user's own", async () => {
    User.findByPk.mockResolvedValue({
      ...archivedUser,
      avatar: "https://example.com/me.png",
      cover: "5/cover.jpg",
    });
    await adminService.deleteUser(ADMIN_ID, 4);
    expect(deleteFileFromS3).not.toHaveBeenCalled();
  });

  it("refuses an account that is not archived", async () => {
    User.findByPk.mockResolvedValue({ ...archivedUser, archived: false });
    await expect(adminService.deleteUser(ADMIN_ID, 4)).rejects.toMatchObject({
      status: 400,
    });
    expect(sequelize.sequelize.transaction).not.toHaveBeenCalled();
  });

  it("refuses an admin account, even archived", async () => {
    User.findByPk.mockResolvedValue({ ...archivedUser, is_admin: true });
    await expect(adminService.deleteUser(ADMIN_ID, 4)).rejects.toMatchObject({
      status: 403,
    });
    expect(sequelize.sequelize.transaction).not.toHaveBeenCalled();
  });

  it("refuses the admin's own account", async () => {
    await expect(
      adminService.deleteUser(ADMIN_ID, ADMIN_ID),
    ).rejects.toMatchObject({ status: 403 });
    expect(User.findByPk).not.toHaveBeenCalled();
  });

  it("answers 404 for an unknown user, 400 for an invalid id", async () => {
    User.findByPk.mockResolvedValue(null);
    await expect(adminService.deleteUser(ADMIN_ID, 99)).rejects.toMatchObject({
      status: 404,
    });
    await expect(adminService.deleteUser(ADMIN_ID, NaN)).rejects.toMatchObject({
      status: 400,
    });
    expect(sequelize.sequelize.transaction).not.toHaveBeenCalled();
  });
});

describe("adminService archived accounts", () => {
  const NOW = new Date("2026-12-09T12:00:00Z").getTime();
  const daysAgo = (days) => new Date(NOW - days * 24 * 60 * 60 * 1000);

  it("counts the archived accounts per age, the ones without a date in none", async () => {
    User.findAll.mockResolvedValue([
      { id: 2, archivedAt: daysAgo(10) },
      { id: 3, archivedAt: daysAgo(30) },
      { id: 4, archivedAt: daysAgo(90) },
      { id: 5, archivedAt: daysAgo(400) },
      { id: 6, archivedAt: null },
    ]);
    await expect(adminService.countArchived(NOW)).resolves.toEqual({
      total: 5,
      counts: { 30: 3, 60: 2, 120: 1, 365: 1 },
    });
    const { where } = User.findAll.mock.calls[0][0];
    expect(where).toEqual({ archived: true, is_admin: false });
  });

  it("only finds the accounts archived before the cutoff, never an admin's", async () => {
    User.findAll.mockResolvedValue([]);
    await adminService.findArchivedOlderThan(60, NOW);
    const { where } = User.findAll.mock.calls[0][0];
    expect(where).toEqual({
      archived: true,
      is_admin: false,
      archivedAt: { [Op.lte]: daysAgo(60) },
    });
  });

  it.each([0, 7, NaN, undefined, "30"])("refuses the age %p", async (days) => {
    await expect(
      adminService.deleteArchivedOlderThan(ADMIN_ID, days, NOW),
    ).rejects.toMatchObject({ status: 400 });
    expect(User.findAll).not.toHaveBeenCalled();
  });

  it("deletes each account with deleteUser, and reports the ones that failed", async () => {
    User.findAll.mockResolvedValue([
      { id: 4, username: "dora" },
      { id: 6, username: "eve" },
      { id: 7, username: "fred" },
    ]);
    User.findByPk.mockImplementation((id) =>
      Promise.resolve(
        id === 6
          ? null
          : {
              id,
              username: "x",
              avatar: null,
              archived: true,
              is_admin: false,
            },
      ),
    );
    Collection.destroy.mockResolvedValue(0);
    const spy = jest.spyOn(adminService, "deleteUser");
    await expect(
      adminService.deleteArchivedOlderThan(ADMIN_ID, 120, NOW),
    ).resolves.toEqual({
      days: 120,
      deleted: 2,
      failed: [{ id: 6, username: "eve", error: "User not found" }],
    });
    expect(spy.mock.calls).toEqual([
      [ADMIN_ID, 4],
      [ADMIN_ID, 6],
      [ADMIN_ID, 7],
    ]);
    expect(User.destroy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });
});

describe("ownAvatarKey", () => {
  it.each([
    [{ id: 4, avatar: "4/a.png" }, "4/a.png"],
    [{ id: 4, avatar: "5/a.png" }, null],
    [{ id: 4, avatar: "a.png" }, null],
    [{ id: 4, avatar: "4/../5/a.png" }, null],
    [{ id: 4, avatar: "https://x/4/a.png" }, null],
    [{ id: 4, avatar: "data:image/png;base64,AAA" }, null],
    [{ id: 4, avatar: null }, null],
  ])("%p -> %p", (user, expected) => {
    expect(ownAvatarKey(user)).toBe(expected);
  });
});

describe("adminService.getStats", () => {
  it("never loads a password, and never returns an access code", async () => {
    User.findAll.mockResolvedValue([
      {
        id: 1,
        username: "admin",
        access_code: "secret-code",
        is_admin: true,
        archived: false,
        createdAt: "2026-01-01",
      },
    ]);
    Picture.findAll.mockResolvedValue([
      { id: 10, key: "k", fingerprint: "0101", createdAt: "2026-01-02" },
    ]);
    Tag.findAll.mockResolvedValue([]);
    Collection.findAll.mockResolvedValue([]);

    const stats = await adminService.getStats(new Date("2026-02-01"));

    const { attributes } = User.findAll.mock.calls[0][0];
    expect(attributes).not.toContain("pwd");
    expect(JSON.stringify(stats)).not.toContain("secret-code");
    expect(JSON.stringify(stats)).not.toContain("0101");
    expect(stats.users.list[0]).toMatchObject({
      id: 1,
      has_access_code: true,
    });
    expect(stats.kpis.withFingerprint).toBe(1);
  });
});
