/**
 * @jest-environment node
 */
import express from "express";

jest.mock("../service/adminService.js", () => {
  class AdminError extends Error {
    constructor(message, status) {
      super(message);
      this.status = status;
    }
  }
  return {
    AdminError,
    adminService: {
      getStats: jest.fn(),
      setArchived: jest.fn(),
      deleteUser: jest.fn(),
    },
  };
});

// Tested in adminEmailsController.test.js
jest.mock("./adminEmailsController.js", () => ({
  router: require("express").Router(),
}));

const { adminService, AdminError } = require("../service/adminService.js");
const { router } = require("./adminController.js");

// The request is authenticated as told by the x-test-* headers (in place of
// the isAuth middleware)
const startApp = () => {
  const app = express();
  app.use(express.json());
  app.use((req, _, next) => {
    req.isAuth = req.headers["x-test-auth"] === "true";
    req.isAdmin = req.headers["x-test-admin"] === "true";
    req.userId = req.isAuth ? 1 : undefined;
    next();
  });
  app.use("/admin", router);
  // Like the SPA fallback of server/index.js
  app.get(/.+/, (req, res) => res.send("spa"));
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

afterAll(() => new Promise((resolve) => server.close(resolve)));

beforeEach(() => {
  Object.values(adminService).forEach((f) => f.mockReset());
});

const LOGGED_OUT = {};
const USER = { "x-test-auth": "true" };
const ADMIN = { "x-test-auth": "true", "x-test-admin": "true" };

const call = (method, path, headers, body) =>
  fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });

describe.each([
  ["GET", "/admin/stats", undefined],
  ["POST", "/admin/users/5/archive", { archived: true }],
  ["DELETE", "/admin/users/5", undefined],
])("%s %s", (method, path, body) => {
  it("answers 401 when logged out", async () => {
    const res = await call(method, path, LOGGED_OUT, body);
    expect(res.status).toBe(401);
  });

  it("answers 403 to a user who is not an admin", async () => {
    const res = await call(method, path, USER, body);
    expect(res.status).toBe(403);
    Object.values(adminService).forEach((f) =>
      expect(f).not.toHaveBeenCalled(),
    );
  });
});

describe("as an admin", () => {
  it("returns the statistics", async () => {
    adminService.getStats.mockResolvedValue({ kpis: { totalUsers: 3 } });
    const res = await call("GET", "/admin/stats", ADMIN);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ kpis: { totalUsers: 3 } });
  });

  it("archives a user, as the admin making the request", async () => {
    adminService.setArchived.mockResolvedValue({ id: 5, archived: true });
    const res = await call("POST", "/admin/users/5/archive", ADMIN, {
      archived: true,
    });
    expect(res.status).toBe(200);
    expect(adminService.setArchived).toHaveBeenCalledWith(1, 5, true);
  });

  it("answers with the status of a refusal", async () => {
    adminService.deleteUser.mockRejectedValue(
      new AdminError("An admin account can't be deleted", 403),
    );
    const res = await call("DELETE", "/admin/users/2", ADMIN);
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toEqual({
      error: "An admin account can't be deleted",
    });
    expect(adminService.deleteUser).toHaveBeenCalledWith(1, 2);
  });

  it("answers 500 without details on an unexpected error", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    adminService.getStats.mockRejectedValue(new Error("password=xyz"));
    const res = await call("GET", "/admin/stats", ADMIN);
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "Internal error" });
    console.error.mockRestore();
  });
});

it("still serves the admin page itself", async () => {
  const res = await call("GET", "/admin", LOGGED_OUT);
  expect(res.status).toBe(200);
  await expect(res.text()).resolves.toBe("spa");
});
