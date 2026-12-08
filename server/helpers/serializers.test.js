/**
 * @jest-environment node
 */
import {
  serializeCollection,
  serializeOwnUser,
  serializeUserForAdmin,
} from "./serializers.js";

const SECRETS = ["pwd", "access_code", "token", "refreshToken"];

const userRow = {
  id: 3,
  username: "jane",
  firstname: "Jane",
  lastname: "Doe",
  email: "jane@example.com",
  pwd: "$2a$12$hash",
  access_code: "1234",
  avatar: null,
  emailSettings: "{}",
  profilSettings: "{}",
  language: "en",
  gender: 3,
  verifiedEmail: true,
  archived: false,
  last_login: "2026-12-01T10:00:00.000Z",
  is_admin: false,
  nb_picture_at_last_login: 12,
  favorites: [1, 2],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

// Sequelize instances expose their data through get({ plain: true })
const asInstance = (data) => ({ get: () => ({ ...data }) });

describe("serializeOwnUser", () => {
  it("never sends the password hash or the access code", () => {
    const user = serializeOwnUser(asInstance(userRow));
    SECRETS.forEach((field) => expect(user).not.toHaveProperty(field));
  });

  it("sends what the client shows of the account", () => {
    expect(serializeOwnUser(userRow)).toMatchObject({
      id: 3,
      username: "jane",
      email: "jane@example.com",
      favorites: [1, 2],
      is_admin: false,
      last_login: userRow.last_login,
    });
  });
});

describe("serializeUserForAdmin", () => {
  it("tells whether the user has an access code, not the code", () => {
    const user = serializeUserForAdmin(asInstance(userRow));
    SECRETS.forEach((field) => expect(user).not.toHaveProperty(field));
    expect(user.has_access_code).toBe(true);
    expect(
      serializeUserForAdmin({ ...userRow, access_code: null }).has_access_code,
    ).toBe(false);
  });

  it("does not send the user's private settings", () => {
    const user = serializeUserForAdmin(userRow);
    expect(user).not.toHaveProperty("emailSettings");
    expect(user).not.toHaveProperty("profilSettings");
  });
});

describe("serializeCollection", () => {
  const collection = {
    id: 9,
    uuid: "c0ffee",
    title: "Mine",
    desc: "",
    pictures: [1],
    sharedWith: [5, 6],
    private: false,
    archived: false,
    userId: 3,
  };

  it("is sent in full to its owner and to admins", () => {
    expect(serializeCollection(collection, { userId: 3 })).toEqual(collection);
    expect(
      serializeCollection(collection, { userId: 8, isAdmin: true }),
    ).toEqual(collection);
  });

  it("hides its owner and who it is shared with from others", () => {
    const shared = serializeCollection(asInstance(collection), {
      userId: "guest",
    });
    expect(shared).toEqual({
      id: 9,
      uuid: "c0ffee",
      title: "Mine",
      desc: "",
      pictures: [1],
    });
  });
});
