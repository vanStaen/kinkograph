/**
 * @jest-environment node
 */
jest.mock("../../helpers/loadEnv.js", () => ({}));
jest.mock("./mailService.js", () => ({
  mailService: { mail: jest.fn(), emailVerifiedNotice: jest.fn() },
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
  User.update = jest.fn();
  return { User };
});

const { User } = require("../../models/User.js");
const { userService } = require("./userService.js");
const { favoriteEventService } = require("./favoriteEventService.js");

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
