/**
 * @jest-environment node
 */
import jsonwebtoken from "jsonwebtoken";

jest.mock("../../models/User.js", () => ({
  User: { findOne: jest.fn(), update: jest.fn() },
}));
jest.mock("../../models/Picture.js", () => ({
  Picture: { count: jest.fn() },
}));
// sequelize pulls in uuid v14, which is ESM only
jest.mock("sequelize", () => ({
  fn: jest.fn(),
  where: jest.fn(),
  col: jest.fn(),
}));
jest.mock("bcryptjs", () => ({ compare: jest.fn() }));

process.env.AUTH_SECRET_KEY = "test-access-secret";
process.env.AUTH_SECRET_KEY_REFRESH = "test-refresh-secret";

const { User } = require("../../models/User.js");
const { Picture } = require("../../models/Picture.js");
const bcrypt = require("bcryptjs");
const { authService } = require("./authService.js");
const { REMEMBER_ME_MAX_AGE_MS } = require("../../helpers/authSession.js");

const user = (overrides = {}) => ({
  id: 3,
  pwd: "$2a$12$hash",
  is_admin: false,
  verifiedEmail: true,
  nb_picture_at_last_login: 10,
  ...overrides,
});

// A request as cookie-session hands it over, with a previous session.
const request = () => ({
  session: { token: "old", refreshToken: "old", other: "stale" },
  sessionOptions: {},
});

const decode = (token, secret) => jsonwebtoken.verify(token, secret);

beforeEach(() => {
  jest.clearAllMocks();
  User.findOne.mockResolvedValue(user());
  User.update.mockResolvedValue([1]);
  Picture.count.mockResolvedValue(12);
  bcrypt.compare.mockResolvedValue(true);
});

describe("authService.login", () => {
  it("reactivates an account the user archived themselves", async () => {
    User.findOne.mockResolvedValue(
      user({ archived: true, selfArchived: true }),
    );
    const result = await authService.login(
      request(),
      "a@b.c",
      null,
      "pwd",
      true,
    );
    expect(result).toMatchObject({ access: true, reactivated: true });
    expect(User.update).toHaveBeenCalledWith(
      { archived: false, archivedAt: null, selfArchived: false },
      { where: { id: 3 } },
    );
  });

  it("never reactivates an account archived by an admin", async () => {
    User.findOne.mockResolvedValue(user({ archived: true }));
    const result = await authService.login(
      request(),
      "a@b.c",
      null,
      "pwd",
      true,
    );
    expect(result).not.toHaveProperty("reactivated");
    expect(User.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ archived: false }),
      expect.anything(),
    );
  });

  it("opens a remembered session with 'Remember me'", async () => {
    const req = request();
    const result = await authService.login(req, "a@b.c", null, "pwd", true);
    expect(result).toMatchObject({ access: true, id: 3 });
    expect(req.session.other).toBeUndefined(); // a clean session
    expect(req.session.remember).toBe(true);
    expect(req.sessionOptions.maxAge).toBe(REMEMBER_ME_MAX_AGE_MS);
    expect(
      decode(req.session.token, process.env.AUTH_SECRET_KEY),
    ).toMatchObject({ userId: 3, isAdmin: false });
    const refresh = decode(
      req.session.refreshToken,
      process.env.AUTH_SECRET_KEY_REFRESH,
    );
    expect(refresh.userId).toBe(3);
    expect(refresh).not.toHaveProperty("isAdmin");
    expect(refresh.exp - refresh.iat).toBe(30 * 24 * 60 * 60);
  });

  it("opens a browser-session with a 1-day refresh token otherwise", async () => {
    const req = request();
    await authService.login(req, "a@b.c", null, "pwd", false);
    expect(req.session.remember).toBe(false);
    expect(req.sessionOptions.maxAge).toBeUndefined();
    const refresh = decode(
      req.session.refreshToken,
      process.env.AUTH_SECRET_KEY_REFRESH,
    );
    expect(refresh.exp - refresh.iat).toBe(24 * 60 * 60);
  });

  it("opens no session for an unverified email", async () => {
    User.findOne.mockResolvedValue(user({ verifiedEmail: false }));
    const req = request();
    await expect(
      authService.login(req, "a@b.c", null, "pwd", true),
    ).rejects.toThrow("Email is not verified!");
    expect(req.session.token).toBe("old");
    expect(User.update).not.toHaveBeenCalled();
  });

  it("opens no session with a wrong password", async () => {
    bcrypt.compare.mockResolvedValue(false);
    const req = request();
    await expect(
      authService.login(req, "a@b.c", null, "bad", true),
    ).rejects.toThrow("Password is incorrect!");
    expect(req.session.token).toBe("old");
  });

  it("does not fail the login when updating last_login fails", async () => {
    User.update.mockRejectedValue(new Error("db down"));
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const req = request();
    await expect(
      authService.login(req, "a@b.c", null, "pwd", true),
    ).resolves.toMatchObject({ access: true });
    consoleError.mockRestore();
  });
});

describe("authService.code", () => {
  it("opens a fresh browser-session", async () => {
    User.findOne.mockResolvedValue(user({ id: 4, is_admin: false }));
    const req = request();
    const result = await authService.code(req, "1234");
    expect(result).toMatchObject({ access: true, id: 4 });
    expect(req.session.other).toBeUndefined();
    expect(req.session.remember).toBe(false);
    expect(req.sessionOptions.maxAge).toBeUndefined();
    expect(
      decode(req.session.refreshToken, process.env.AUTH_SECRET_KEY_REFRESH)
        .userId,
    ).toBe(4);
  });

  it("rejects a wrong code", async () => {
    User.findOne.mockResolvedValue(null);
    await expect(authService.code(request(), "0000")).rejects.toThrow(
      "Wrong access code!",
    );
  });

  describe("with the guest code of ACCESS_CODE_GUEST", () => {
    afterEach(() => delete process.env.ACCESS_CODE_GUEST);

    it("opens a guest browser-session", async () => {
      process.env.ACCESS_CODE_GUEST = "Kg42xZ";
      const req = request();
      expect(await authService.code(req, "Kg42xZ")).toEqual({
        access: true,
        id: "guest",
      });
      expect(
        decode(req.session.token, process.env.AUTH_SECRET_KEY),
      ).toMatchObject({ userId: "guest", isAdmin: false });
      expect(req.session.remember).toBe(false);
      expect(User.findOne).not.toHaveBeenCalled();
    });

    it("is matched exactly", async () => {
      process.env.ACCESS_CODE_GUEST = "Kg42xZ";
      User.findOne.mockResolvedValue(null);
      await expect(authService.code(request(), "kg42xz")).rejects.toThrow(
        "Wrong access code!",
      );
    });

    it("still lets users log in with their own code", async () => {
      process.env.ACCESS_CODE_GUEST = "Kg42xZ";
      User.findOne.mockResolvedValue(user({ id: 4 }));
      expect(await authService.code(request(), "1234")).toMatchObject({
        access: true,
        id: 4,
      });
    });

    it("is ignored when it is not set", async () => {
      process.env.ACCESS_CODE_GUEST = "";
      User.findOne.mockResolvedValue(null);
      await expect(authService.code(request(), "")).rejects.toThrow(
        "Wrong access code!",
      );
    });
  });
});

describe("authService.guest", () => {
  it("opens a guest browser-session", async () => {
    const req = request();
    expect(await authService.guest(req)).toEqual({
      access: true,
      id: "guest",
    });
    expect(
      decode(req.session.token, process.env.AUTH_SECRET_KEY),
    ).toMatchObject({ userId: "guest", isAdmin: false });
    expect(req.session.remember).toBe(false);
    expect(req.sessionOptions.maxAge).toBeUndefined();
  });

  it("is reset for guests only", async () => {
    const guest = { userId: "guest", session: {} };
    expect(await authService.resetGuestAccess(guest)).toBe(true);
    expect(guest.session).toBeNull();
    const member = { userId: 3, session: { token: "t" } };
    await authService.resetGuestAccess(member);
    expect(member.session).toEqual({ token: "t" });
  });
});

describe("authService.access", () => {
  it("tells a guest session from a member's", async () => {
    expect(await authService.access({ isAuth: true, userId: "guest" })).toEqual(
      { access: true, guest: true },
    );
    expect(await authService.access({ isAuth: true, userId: 7 })).toEqual({
      access: true,
      guest: false,
    });
    expect(await authService.access({ isAuth: false })).toEqual({
      access: false,
      guest: false,
    });
  });
});
