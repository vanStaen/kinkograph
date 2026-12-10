/**
 * @jest-environment node
 */
jest.mock("../../helpers/loadEnv.js", () => ({}));
// uuid v14 (used by sequelize) is ESM only
jest.mock("uuid", () => ({ v4: () => "uuid" }));
const otherModel = () => ({ findAll: jest.fn(async () => []) });
jest.mock("../../models/Collection.js", () => ({ Collection: otherModel() }));
jest.mock("../../models/Follow.js", () => ({ Follow: otherModel() }));
jest.mock("../../models/Friendship.js", () => ({ Friendship: otherModel() }));
jest.mock("../../models/Picture.js", () => ({ Picture: otherModel() }));
jest.mock("./mailService.js", () => ({
  mailService: {
    mail: jest.fn(),
    emailVerifiedNotice: jest.fn(),
    emailChange: jest.fn(async () => true),
  },
}));
jest.mock("../../helpers/avatar.js", () => ({
  avatarUrlOf: jest.fn(async (user) =>
    user.avatar ? `https://signed/${user.avatar}` : null,
  ),
}));
jest.mock("./favoriteEventService.js", () => ({
  favoriteEventService: { recordChanges: jest.fn() },
}));
jest.mock("../../models/User.js", () => {
  const User = jest.fn(function (data) {
    this.data = data;
    this.save = jest.fn().mockResolvedValue(this);
  });
  User.findAll = jest.fn();
  User.findOne = jest.fn();
  User.findByPk = jest.fn();
  User.update = jest.fn();
  return { User };
});

const { User } = require("../../models/User.js");
const { userService } = require("./userService.js");
const { favoriteEventService } = require("./favoriteEventService.js");
const { mailService } = require("./mailService.js");
const bcrypt = require("bcryptjs");

const row = {
  id: 3,
  username: "jane",
  firstname: "Jane",
  email: "jane@example.com",
  pwd: "$2a$12$hash",
  access_code: "1234",
  emailSettings: "{}",
  favorites: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  User.findAll.mockResolvedValue([{ get: () => ({ ...row }) }]);
  User.findOne.mockResolvedValue(null);
  User.findByPk.mockResolvedValue({
    id: 3,
    username: "jane",
    username_changes: 0,
    is_admin: false,
  });
});

describe("userService.getUser", () => {
  it("reads and sends no secret", async () => {
    const [user] = await userService.getUser(3);
    const { attributes } = User.findAll.mock.calls[0][0];
    expect(attributes).not.toContain("pwd");
    expect(attributes).not.toContain("access_code");
    expect(user).not.toHaveProperty("pwd");
    expect(user).not.toHaveProperty("access_code");
    expect(user.email).toBe("jane@example.com");
  });

  it("sends the avatar as a URL to show", async () => {
    User.findAll.mockResolvedValue([
      { get: () => ({ ...row, avatar: "3/avatar_x.jpg" }) },
    ]);
    const [user] = await userService.getUser(3);
    expect(user.avatarUrl).toBe("https://signed/3/avatar_x.jpg");
  });
});

describe("userService.getUsers (admin)", () => {
  it("never sends a password hash or an access code", async () => {
    const [user] = await userService.getUsers();
    const { attributes } = User.findAll.mock.calls[0][0];
    expect(attributes).not.toContain("pwd");
    expect(user).not.toHaveProperty("pwd");
    expect(user).not.toHaveProperty("access_code");
    expect(user).not.toHaveProperty("emailSettings");
    expect(user.has_access_code).toBe(true);
  });
});

describe("userService.addUser", () => {
  const input = {
    username: "eve",
    email: "eve@example.com",
    pwd: "secret",
    access_code: "0000",
  };

  it("ignores an access code sent by a visitor", async () => {
    await userService.addUser(input);
    const created = User.mock.instances[0].data;
    expect(created.access_code).toBeUndefined();
    expect(created.pwd).not.toBe("secret"); // hashed
  });

  it("lets an admin create a user with an access code", async () => {
    await userService.addUser(input, { isAdmin: true });
    expect(User.mock.instances[0].data.access_code).toBe("0000");
  });
});

describe("userService.updateUser (favorites)", () => {
  it("records the favorites added and removed, for the profile activity", async () => {
    User.findOne.mockResolvedValue({ id: 3, favorites: [1, 2] });
    User.update.mockResolvedValue([1, {}]);
    await userService.updateUser(3, { input: { favorites: [2, 9] } });
    expect(User.update).toHaveBeenCalledWith(
      { favorites: [2, 9] },
      expect.anything(),
    );
    expect(favoriteEventService.recordChanges).toHaveBeenCalledWith(
      3,
      [1, 2],
      [2, 9],
    );
  });

  it("records nothing when the favorites are not changed", async () => {
    User.update.mockResolvedValue([1, {}]);
    await userService.updateUser(3, { input: { language: "fr" } });
    expect(User.findOne).not.toHaveBeenCalled();
    expect(favoriteEventService.recordChanges).not.toHaveBeenCalled();
  });
});

describe("userService.updateUser (account and settings)", () => {
  beforeEach(() => User.update.mockResolvedValue([1, {}]));

  it("saves only the known settings with a valid value", async () => {
    await userService.updateUser(3, {
      input: {
        profilSettings: JSON.stringify({ adult: "blur", hacked: true }),
        emailSettings: { digest: "sometimes", newFollower: true },
      },
    });
    expect(User.update).toHaveBeenCalledWith(
      {
        profilSettings: '{"adult":"blur"}',
        emailSettings: '{"newFollower":true}',
      },
      expect.anything(),
    );
  });

  it.each([["ab"], ["with space"], ["jane@example.com"]])(
    "refuses the username %p",
    async (username) => {
      await expect(
        userService.updateUser(3, { input: { username } }),
      ).rejects.toMatchObject({ status: 400 });
      expect(User.update).not.toHaveBeenCalled();
    },
  );

  it("refuses a username another account has", async () => {
    User.findOne.mockResolvedValue({ id: 9 });
    await expect(
      userService.updateUser(3, { input: { username: "eve" } }),
    ).rejects.toThrow("already taken");
  });

  it("saves a new username and counts the change", async () => {
    User.findByPk.mockResolvedValue({
      id: 3,
      username: "jane",
      username_changes: 1,
      is_admin: false,
    });
    await userService.updateUser(3, { input: { username: " janet " } });
    expect(User.update).toHaveBeenCalledWith(
      { username: "janet", username_changes: 2 },
      expect.anything(),
    );
  });

  it("does not count the current username as a change", async () => {
    await userService.updateUser(3, { input: { username: "jane" } });
    expect(User.update).toHaveBeenCalledWith({}, expect.anything());
  });

  it("refuses a 4th change of the username", async () => {
    User.findByPk.mockResolvedValue({
      id: 3,
      username: "jane",
      username_changes: 3,
      is_admin: false,
    });
    await expect(
      userService.updateUser(3, { input: { username: "janet" } }),
    ).rejects.toMatchObject({ status: 403 });
    expect(User.update).not.toHaveBeenCalled();
  });

  it("refuses a forbidden username", async () => {
    await expect(
      userService.updateUser(3, { input: { username: "admin" } }),
    ).rejects.toMatchObject({ status: 400 });
  });

  describe("for an admin", () => {
    beforeEach(() =>
      User.findByPk.mockResolvedValue({
        id: 3,
        username: "jane",
        username_changes: 10,
        is_admin: true,
      }),
    );

    it.each([["admin"], ["ab"], ["with space"], ["jane@example.com"]])(
      "allows the username %p, after any number of changes",
      async (username) => {
        await userService.updateUser(3, { input: { username } });
        expect(User.update).toHaveBeenCalledWith(
          { username, username_changes: 11 },
          expect.anything(),
        );
      },
    );

    it("still refuses an empty username", async () => {
      await expect(
        userService.updateUser(3, { input: { username: "  " } }),
      ).rejects.toMatchObject({ status: 400 });
    });

    it("still refuses a username another account has", async () => {
      User.findOne.mockResolvedValue({ id: 9 });
      await expect(
        userService.updateUser(3, { input: { username: "eve" } }),
      ).rejects.toThrow("already taken");
    });
  });

  it("refuses an unknown language", async () => {
    await expect(
      userService.updateUser(3, { input: { language: "xx" } }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("never changes the password without the current one", async () => {
    await userService.updateUser(3, { input: { password: "new", pwd: "x" } });
    expect(User.update).toHaveBeenCalledWith({}, expect.anything());
  });
});

describe("userService.archiveOwnAccount", () => {
  it("archives the account, to be reactivated by a login", async () => {
    User.findOne.mockResolvedValue({ id: 3, is_admin: false, archived: false });
    await expect(userService.archiveOwnAccount(3)).resolves.toEqual({
      archived: true,
    });
    expect(User.update).toHaveBeenCalledWith(
      { archived: true, selfArchived: true, archivedAt: expect.any(Date) },
      { where: { id: 3 } },
    );
  });

  it("keeps the archive date of an account already archived", async () => {
    User.findOne.mockResolvedValue({ id: 3, is_admin: false, archived: true });
    await userService.archiveOwnAccount(3);
    expect(User.update).toHaveBeenCalledWith(
      { archived: true, selfArchived: true },
      { where: { id: 3 } },
    );
  });

  it("refuses to archive an admin account", async () => {
    User.findOne.mockResolvedValue({ id: 3, is_admin: true, archived: false });
    await expect(userService.archiveOwnAccount(3)).rejects.toMatchObject({
      status: 403,
    });
    expect(User.update).not.toHaveBeenCalled();
  });

  it("is not changed by a PATCH of the user", async () => {
    User.update.mockResolvedValue([1, []]);
    await userService.updateUser(3, { input: { archived: true } });
    expect(User.update.mock.calls[0][0]).not.toHaveProperty("archived");
  });
});

describe("password and email changes", () => {
  let pwd;
  beforeAll(async () => {
    pwd = await bcrypt.hash("current-pass", 4);
  });

  it("changes the password when the current one is right", async () => {
    User.findOne.mockResolvedValue({ id: 3, pwd });
    await userService.changeOwnPassword(3, "current-pass", "new-password");
    const [{ pwd: saved }] = User.update.mock.calls[0];
    expect(await bcrypt.compare("new-password", saved)).toBe(true);
  });

  it("refuses a wrong current password, and a short new one", async () => {
    User.findOne.mockResolvedValue({ id: 3, pwd });
    await expect(
      userService.changeOwnPassword(3, "wrong", "new-password"),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      userService.changeOwnPassword(3, "current-pass", "short"),
    ).rejects.toMatchObject({ status: 400 });
    expect(User.update).not.toHaveBeenCalled();
  });

  it("sends a link to the new email, and keeps the old one until then", async () => {
    User.findOne
      .mockResolvedValueOnce({ id: 3, pwd, email: "jane@example.com" })
      .mockResolvedValueOnce(null);
    await userService.requestEmailChange(3, "current-pass", "new@example.com");
    expect(mailService.emailChange).toHaveBeenCalledWith(
      expect.objectContaining({ id: 3 }),
      "new@example.com",
    );
    expect(User.update).not.toHaveBeenCalled();
  });

  it("refuses an email another account uses", async () => {
    User.findOne
      .mockResolvedValueOnce({ id: 3, pwd, email: "jane@example.com" })
      .mockResolvedValueOnce({ id: 9 });
    await expect(
      userService.requestEmailChange(3, "current-pass", "eve@example.com"),
    ).rejects.toThrow("already associated");
  });
});

describe("userService.exportData", () => {
  it("has the account, settings and favorites, never a secret", async () => {
    User.findOne.mockResolvedValue({ get: () => ({ ...row }) });
    const data = await userService.exportData(3);
    expect(data.account.username).toBe("jane");
    expect(data.settings.emails.digest).toBe("quarterly");
    expect(JSON.stringify(data)).not.toContain("$2a$12$hash");
    expect(JSON.stringify(data)).not.toContain("1234");
  });
});
