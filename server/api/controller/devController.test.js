/**
 * @jest-environment node
 */
import fs from "fs";
import os from "os";
import path from "path";
import express from "express";

// loadEnv.js uses import.meta (ESM only); the tests set the env themselves.
jest.mock("../../helpers/loadEnv.js", () => ({}));
jest.mock("../../models/User.js", () => ({
  User: { findAll: jest.fn(), findByPk: jest.fn(), update: jest.fn() },
}));

const { User } = require("../../models/User.js");
const { router, devOnly } = require("./devController.js");
const { getDevUserId } = require("../../lib/devUser.js");

// A small app wired like server/index.js (without the auth: the guard checks
// the environment and the peer itself)
const startApp = () => {
  const app = express();
  app.use(express.json());
  app.use("/dev", router);
  app.use((req, res) => res.status(404).json({ error: "fell through" }));
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
};

let server;
let baseUrl;
let dir;

beforeAll(async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  server = await startApp();
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(() => {
  console.warn.mockRestore();
  return new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "kg-devctl-"));
  process.env.DEV_USER_FILE = path.join(dir, "dev-user.json");
  process.env.DEV_AUTH_BYPASS = "true";
  process.env.NODE_ENV = "development";
  User.findAll.mockReset();
  User.findByPk.mockReset();
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  delete process.env.DEV_USER_FILE;
  delete process.env.DEV_AUTH_BYPASS;
  process.env.NODE_ENV = "test";
});

const get = (route) => fetch(`${baseUrl}/dev${route}`);

const put = (userId) =>
  fetch(`${baseUrl}/dev/user`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });

const ROUTES = ["/status", "/users", "/user"];

describe("dev routes guard", () => {
  it.each(ROUTES)("hides GET %s without DEV_AUTH_BYPASS=true", async (r) => {
    process.env.DEV_AUTH_BYPASS = "false";
    expect((await get(r)).status).toBe(404);
  });

  it.each(ROUTES)("hides GET %s in production", async (route) => {
    process.env.NODE_ENV = "production";
    expect((await get(route)).status).toBe(404);
  });

  it("refuses to change the user outside development", async () => {
    process.env.NODE_ENV = "production";
    User.findByPk.mockResolvedValue({ id: 2 });
    expect((await put(2)).status).toBe(404);
    expect(User.findByPk).not.toHaveBeenCalled();
    expect(fs.existsSync(process.env.DEV_USER_FILE)).toBe(false);
  });

  const runGuard = (remoteAddress, headers = {}) => {
    const res = { status: jest.fn(() => res), json: jest.fn(() => res) };
    const next = jest.fn();
    devOnly({ socket: { remoteAddress }, headers, ip: "127.0.0.1" }, res, next);
    return { res, next };
  };

  it("refuses a request from another machine, even in development", () => {
    const { res, next } = runGuard("192.168.1.20", {
      host: "localhost:5009",
      "x-forwarded-for": "127.0.0.1",
    });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("lets a local request through in development", () => {
    const { res, next } = runGuard("::1");
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe("dev routes", () => {
  it("tell the client that it runs in development", async () => {
    const res = await get("/status");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ devMode: true, userId: 1 });
  });

  it("list the users and the current one", async () => {
    const users = [
      { id: 1, username: "admin", is_admin: true, archived: false },
      { id: 2, username: "bob", is_admin: false, archived: true },
    ];
    User.findAll.mockResolvedValue(users);
    const res = await get("/users");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: 1, users });
    expect(User.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        attributes: [
          "id",
          "username",
          "firstname",
          "lastname",
          "is_admin",
          "archived",
        ],
      }),
    );
  });

  it("answer 500 when the users cannot be loaded", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    User.findAll.mockRejectedValue(new Error("db down"));
    expect((await get("/users")).status).toBe(500);
    console.error.mockRestore();
  });

  it("change the user, and keep the choice", async () => {
    User.findByPk.mockResolvedValue({ id: 2 });
    const res = await put(2);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: 2 });
    expect(getDevUserId()).toBe(2);
    expect(await (await get("/user")).json()).toEqual({ userId: 2 });
  });

  it("refuse an unknown user", async () => {
    User.findByPk.mockResolvedValue(null);
    expect((await put(99)).status).toBe(404);
    expect(getDevUserId()).toBe(1);
  });

  it.each([0, -1, 1.5, "abc", null])("refuse the id %p", async (userId) => {
    expect((await put(userId)).status).toBe(400);
    expect(User.findByPk).not.toHaveBeenCalled();
  });
});
