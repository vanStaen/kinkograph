/**
 * @jest-environment node
 */
import express from "express";
import jsonwebtoken from "jsonwebtoken";

// loadEnv.js uses import.meta (ESM only); the tests set the env themselves.
jest.mock("../helpers/loadEnv.js", () => ({}));
jest.mock("../models/User.js", () => ({
  User: { update: jest.fn(), findByPk: jest.fn() },
}));

process.env.COOKIE_KEY_1 = "test-cookie-key";
process.env.AUTH_SECRET_KEY = "test-access-secret";
process.env.AUTH_SECRET_KEY_REFRESH = "test-refresh-secret";

const fs = require("fs");
const os = require("os");
const path = require("path");

// The dev user chosen in the Dev tab: a file of this test only
const devDir = fs.mkdtempSync(path.join(os.tmpdir(), "kg-isauth-"));
process.env.DEV_USER_FILE = path.join(devDir, "dev-user.json");

const { User } = require("../models/User.js");
const cookieSession = require("./cookieSession.js").default;
const isAuthModule = require("./isAuth.js");
const isAuth = isAuthModule.default;
const {
  GUEST_USER_ID,
  REMEMBER_ME_MAX_AGE_MS,
  setAuthSession,
} = require("../helpers/authSession.js");

const DAY_IN_MS = 24 * 60 * 60 * 1000;

// A small app wired like server/index.js: cookie-session, then isAuth.
const startApp = () => {
  const app = express();
  app.set("trust proxy", true);
  app.use(express.json());
  app.use(cookieSession);
  app.use(isAuth);
  app.post("/login", (req, res) => {
    req.session = {};
    setAuthSession(
      req,
      { userId: req.body.userId ?? 42, isAdmin: req.body.isAdmin ?? false },
      req.body.remind,
    );
    res.json({ success: true });
  });
  app.get("/access", (req, res) =>
    res.json({
      access: req.isAuth,
      userId: req.userId ?? null,
      isAdmin: req.isAdmin ?? null,
    }),
  );
  // Lets a test write the session as an older server version would have.
  app.post("/session", (req, res) => {
    req.session = req.body;
    res.json({});
  });
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
};

let server;
let baseUrl;

beforeAll(async () => {
  server = await startApp();
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(() => {
  fs.rmSync(devDir, { recursive: true, force: true });
  delete process.env.DEV_USER_FILE;
  return new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
  delete process.env.DEV_AUTH_BYPASS;
  process.env.NODE_ENV = "test";
  User.update.mockReset();
  User.update.mockResolvedValue([1]);
  User.findByPk.mockReset();
  User.findByPk.mockResolvedValue({ id: 7, is_admin: false });
});

const sessionCookies = (response) =>
  response.headers
    .getSetCookie()
    .filter((cookie) => cookie.startsWith("session"));

const cookieHeader = (setCookies) =>
  setCookies.map((cookie) => cookie.split(";")[0]).join("; ");

const expiryOf = (setCookie) => {
  const match = /expires=([^;]+)/i.exec(setCookie);
  return match ? new Date(match[1]).getTime() : null;
};

const login = (body) =>
  fetch(`${baseUrl}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const access = (cookie, headers = {}) =>
  fetch(`${baseUrl}/access`, { headers: { cookie, ...headers } }).then((res) =>
    res.json().then((body) => ({ res, body })),
  );

const writeSession = async (session) => {
  const res = await fetch(`${baseUrl}/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(session),
  });
  return cookieHeader(sessionCookies(res));
};

const expiredAccessToken = (claims) =>
  jsonwebtoken.sign(
    { ...claims, exp: Math.floor(Date.now() / 1000) - 60 },
    process.env.AUTH_SECRET_KEY,
  );

const refreshToken = (claims, expiresIn = "1d") =>
  jsonwebtoken.sign(claims, process.env.AUTH_SECRET_KEY_REFRESH, {
    expiresIn,
  });

const NOT_LOGGED_IN = { access: false, userId: null, isAdmin: false };

describe("session cookie", () => {
  it("is persistent for 30 days with 'Remember me'", async () => {
    const cookies = sessionCookies(await login({ remind: true }));
    expect(cookies).toHaveLength(2); // the session and its signature
    cookies.forEach((cookie) => {
      const expiry = expiryOf(cookie);
      expect(expiry).not.toBeNull();
      expect(expiry - Date.now()).toBeGreaterThan(29 * DAY_IN_MS);
      expect(cookie).toMatch(/httponly/i);
      expect(cookie).toMatch(/samesite=lax/i);
      // http on localhost: not Secure, and no domain (host-only cookie)
      expect(cookie).not.toMatch(/secure/i);
      expect(cookie).not.toMatch(/domain=/i);
    });
  });

  it("is a browser-session cookie without 'Remember me'", async () => {
    const cookies = sessionCookies(await login({ remind: false }));
    expect(cookies).toHaveLength(2);
    cookies.forEach((cookie) => expect(expiryOf(cookie)).toBeNull());
  });

  it("is marked Secure on https (behind the proxy)", async () => {
    const res = await fetch(`${baseUrl}/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Set by Heroku's router ("trust proxy" is on, as in server/index.js)
        "X-Forwarded-Proto": "https",
      },
      body: JSON.stringify({ remind: true }),
    });
    const cookies = sessionCookies(res);
    expect(cookies).toHaveLength(2);
    cookies.forEach((cookie) => expect(cookie).toMatch(/; secure/i));
  });

  it("authenticates the next requests and keeps the cookie persistent", async () => {
    const cookie = cookieHeader(sessionCookies(await login({ remind: true })));
    // A few seconds later (tokens signed within the same second are equal,
    // and an unchanged session is not sent again)
    const now = Date.now() + 5000;
    const dateNow = jest.spyOn(Date, "now").mockReturnValue(now);
    const { res, body } = await access(cookie);
    dateNow.mockRestore();
    expect(body).toEqual({ access: true, userId: 42, isAdmin: false });
    expect(User.update).toHaveBeenCalled();
    const renewed = sessionCookies(res);
    expect(renewed.length).toBeGreaterThan(0);
    renewed.forEach((setCookie) =>
      expect(expiryOf(setCookie) - Date.now()).toBeGreaterThan(29 * DAY_IN_MS),
    );
  });

  it("keeps a browser-session cookie without 'Remember me'", async () => {
    const cookie = cookieHeader(sessionCookies(await login({ remind: false })));
    const { res, body } = await access(cookie);
    expect(body.access).toBe(true);
    sessionCookies(res).forEach((setCookie) =>
      expect(expiryOf(setCookie)).toBeNull(),
    );
  });

  it("rejects requests without a session", async () => {
    const { body } = await access("");
    expect(body).toEqual(NOT_LOGGED_IN);
  });

  it("rejects a session signed with another secret", async () => {
    const cookie = await writeSession({
      token: jsonwebtoken.sign({ userId: 1, isAdmin: true }, "forged"),
    });
    const { body } = await access(cookie);
    expect(body).toEqual(NOT_LOGGED_IN);
  });
});

describe("last_login", () => {
  it("does not fail the request when the update fails", async () => {
    User.update.mockRejectedValue(new Error("db down"));
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const cookie = cookieHeader(sessionCookies(await login({ remind: true })));
    const { body } = await access(cookie);
    expect(body).toEqual({ access: true, userId: 42, isAdmin: false });
    await new Promise((resolve) => setImmediate(resolve));
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("does not fail the request when the update throws", async () => {
    User.update.mockImplementation(() => {
      throw new Error("db down");
    });
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const cookie = cookieHeader(sessionCookies(await login({ remind: true })));
    const { body } = await access(cookie);
    expect(body.access).toBe(true);
    consoleError.mockRestore();
  });

  it("does not wait for the update", async () => {
    User.update.mockReturnValue(new Promise(() => {})); // never settles
    const cookie = cookieHeader(sessionCookies(await login({ remind: true })));
    const { body } = await access(cookie);
    expect(body.access).toBe(true);
  });

  it("is not recorded for guests", async () => {
    const cookie = cookieHeader(
      sessionCookies(await login({ userId: GUEST_USER_ID, remind: false })),
    );
    const { body } = await access(cookie);
    expect(body).toEqual({
      access: true,
      userId: GUEST_USER_ID,
      isAdmin: false,
    });
    expect(User.update).not.toHaveBeenCalled();
  });
});

describe("expired access token", () => {
  it("is renewed from a valid refresh token", async () => {
    const cookie = await writeSession({
      token: expiredAccessToken({ userId: 7, isAdmin: false }),
      refreshToken: refreshToken({ userId: 7 }),
      remember: true,
    });
    const { res, body } = await access(cookie);
    expect(body).toEqual({ access: true, userId: 7, isAdmin: false });
    expect(sessionCookies(res).length).toBeGreaterThan(0);
  });

  it("takes the admin rights from the database, not from the tokens", async () => {
    User.findByPk.mockResolvedValue({ id: 7, is_admin: false });
    const cookie = await writeSession({
      token: expiredAccessToken({ userId: 7, isAdmin: true }),
      // Refresh tokens of older versions carried isAdmin
      refreshToken: refreshToken({ userId: 7, isAdmin: true }),
    });
    const { body } = await access(cookie);
    expect(body).toEqual({ access: true, userId: 7, isAdmin: false });
    expect(User.findByPk).toHaveBeenCalledWith(7, expect.anything());
  });

  it("grants the admin rights the database gives", async () => {
    User.findByPk.mockResolvedValue({ id: 7, is_admin: true });
    const cookie = await writeSession({
      token: expiredAccessToken({ userId: 7, isAdmin: false }),
      refreshToken: refreshToken({ userId: 7 }),
    });
    const { body } = await access(cookie);
    expect(body).toEqual({ access: true, userId: 7, isAdmin: true });
  });

  it("logs out a user who does not exist any more", async () => {
    User.findByPk.mockResolvedValue(null);
    const cookie = await writeSession({
      token: expiredAccessToken({ userId: 7, isAdmin: false }),
      refreshToken: refreshToken({ userId: 7 }),
    });
    const { res, body } = await access(cookie);
    expect(body).toEqual(NOT_LOGGED_IN);
    // The session cookie is cleared
    sessionCookies(res).forEach((setCookie) =>
      expect(setCookie).toMatch(/expires=Thu, 01 Jan 1970/i),
    );
  });

  it("keeps the session when the database cannot answer", async () => {
    User.findByPk.mockRejectedValue(new Error("db down"));
    const consoleError = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const cookie = await writeSession({
      token: expiredAccessToken({ userId: 7, isAdmin: false }),
      refreshToken: refreshToken({ userId: 7 }),
    });
    const { res, body } = await access(cookie);
    expect(body).toEqual(NOT_LOGGED_IN);
    expect(sessionCookies(res)).toHaveLength(0);
    consoleError.mockRestore();
  });

  it("renews a guest session without asking the database", async () => {
    const cookie = await writeSession({
      token: expiredAccessToken({ userId: GUEST_USER_ID, isAdmin: false }),
      refreshToken: refreshToken({ userId: GUEST_USER_ID }),
      remember: false,
    });
    const { body } = await access(cookie);
    expect(body).toEqual({
      access: true,
      userId: GUEST_USER_ID,
      isAdmin: false,
    });
    expect(User.findByPk).not.toHaveBeenCalled();
  });

  it("keeps sessions from before the 'remember' flag remembered", async () => {
    const cookie = await writeSession({
      token: expiredAccessToken({ userId: 7, isAdmin: false }),
      refreshToken: refreshToken({ userId: 7, isAdmin: false }, "7d"),
    });
    const { res, body } = await access(cookie);
    expect(body.access).toBe(true);
    const renewed = sessionCookies(res);
    expect(renewed.length).toBeGreaterThan(0);
    renewed.forEach((setCookie) =>
      expect(expiryOf(setCookie) - Date.now()).toBeGreaterThan(
        REMEMBER_ME_MAX_AGE_MS - DAY_IN_MS,
      ),
    );
  });

  it("is rejected without a valid refresh token", async () => {
    const cookie = await writeSession({
      token: expiredAccessToken({ userId: 7, isAdmin: false }),
      refreshToken: "not-a-token",
    });
    const { body } = await access(cookie);
    expect(body).toEqual(NOT_LOGGED_IN);
  });

  it("is rejected with an expired refresh token", async () => {
    const cookie = await writeSession({
      token: expiredAccessToken({ userId: 7, isAdmin: false }),
      refreshToken: jsonwebtoken.sign(
        { userId: 7, exp: Math.floor(Date.now() / 1000) - 60 },
        process.env.AUTH_SECRET_KEY_REFRESH,
      ),
    });
    const { body } = await access(cookie);
    expect(body).toEqual(NOT_LOGGED_IN);
  });
});

describe("dev auth bypass", () => {
  it("is off unless DEV_AUTH_BYPASS=true", async () => {
    process.env.NODE_ENV = "development";
    expect(isAuthModule.isDevBypassEnabled()).toBe(false);
    const { body } = await access("", { Host: "localhost:5009" });
    expect(body).toEqual(NOT_LOGGED_IN);
  });

  it("is never on in production", async () => {
    process.env.DEV_AUTH_BYPASS = "true";
    process.env.NODE_ENV = "production";
    expect(isAuthModule.isDevBypassEnabled()).toBe(false);
    const { body } = await access("", { Host: "localhost:5009" });
    expect(body).toEqual(NOT_LOGGED_IN);
  });

  describe("when enabled", () => {
    beforeEach(() => {
      process.env.DEV_AUTH_BYPASS = "true";
      process.env.NODE_ENV = "development";
      fs.rmSync(process.env.DEV_USER_FILE, { force: true });
    });

    afterEach(() => {
      delete process.env.DEV_USER_ID;
    });

    it("authenticates local requests as the user 1 by default", async () => {
      User.findByPk.mockResolvedValue({ id: 1, is_admin: true });
      // The test server only listens on 127.0.0.1: the peer is loopback.
      const { body } = await access("");
      expect(body).toEqual({ access: true, userId: 1, isAdmin: true });
      expect(User.findByPk).toHaveBeenCalledWith(1, expect.anything());
    });

    it("falls back to DEV_USER_ID", async () => {
      process.env.DEV_USER_ID = "4";
      User.findByPk.mockResolvedValue({ id: 4, is_admin: true });
      const { body } = await access("");
      expect(body).toEqual({ access: true, userId: 4, isAdmin: true });
    });

    it("authenticates as the user chosen in the Dev tab", async () => {
      fs.writeFileSync(process.env.DEV_USER_FILE, '{"userId":7}');
      const { body } = await access("");
      expect(body).toEqual({ access: true, userId: 7, isAdmin: false });
      expect(User.findByPk).toHaveBeenCalledWith(7, expect.anything());
    });

    it("takes the admin rights of the user from the database", async () => {
      fs.writeFileSync(process.env.DEV_USER_FILE, '{"userId":7}');
      User.findByPk.mockResolvedValue({ id: 7, is_admin: true });
      expect((await access("")).body.isAdmin).toBe(true);
      User.findByPk.mockResolvedValue({ id: 7, is_admin: false });
      expect((await access("")).body.isAdmin).toBe(false);
    });

    it("gives no admin rights when the database cannot answer", async () => {
      jest.spyOn(console, "error").mockImplementation(() => {});
      User.findByPk.mockRejectedValue(new Error("db down"));
      const { body } = await access("");
      expect(body).toEqual({ access: true, userId: 1, isAdmin: false });
      console.error.mockRestore();
    });
  });

  const runIsAuth = (req) =>
    new Promise((resolve) => isAuth(req, {}, () => resolve(req)));

  it("ignores the Host header and X-Forwarded-For of remote requests", async () => {
    process.env.DEV_AUTH_BYPASS = "true";
    process.env.NODE_ENV = "development";
    const req = await runIsAuth({
      socket: { remoteAddress: "10.1.2.3" },
      headers: { host: "localhost:5009", "x-forwarded-for": "127.0.0.1" },
      ip: "127.0.0.1",
      get: () => "localhost:5009",
      session: {},
    });
    expect(req.isAuth).toBe(false);
    expect(req.isAdmin).toBe(false);
  });
});
