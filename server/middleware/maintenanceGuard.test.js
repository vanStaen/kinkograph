/**
 * @jest-environment node
 */
import express from "express";

jest.mock("../api/service/maintenanceService.js", () => ({
  maintenanceService: { get: jest.fn() },
}));

const { maintenanceService } = require("../api/service/maintenanceService.js");
const {
  default: maintenanceGuard,
  MAINTENANCE_GUARDED_PATHS,
} = require("./maintenanceGuard.js");
const {
  router: MaintenanceRouter,
} = require("../api/controller/maintenanceController.js");

// Mounted as in server/index.js, every route answering "ok". The request is
// authenticated as told by the x-test-* headers (in place of isAuth).
const startApp = () => {
  const app = express();
  app.use((req, _, next) => {
    req.isAuth = req.headers["x-test-auth"] === "true";
    req.isAdmin = req.headers["x-test-admin"] === "true";
    next();
  });
  app.use(MAINTENANCE_GUARDED_PATHS, maintenanceGuard);
  app.use("/maintenance", MaintenanceRouter);
  app.get("/healthcheck", (req, res) => res.json({ status: "ok" }));
  app.all(/.*/, (req, res) => res.json({ ok: true }));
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

beforeEach(() => jest.clearAllMocks());

const VISITOR = {};
const USER = { "x-test-auth": "true" };
const ADMIN = { "x-test-auth": "true", "x-test-admin": "true" };

const call = (method, path, headers = VISITOR) =>
  fetch(`${baseUrl}${path}`, { method, headers });

// Every API route of Kinkograph closed while offline
const CLOSED = [
  ["GET", "/user"],
  ["PATCH", "/user"],
  ["POST", "/user/changepassword"],
  ["POST", "/mail/recover"],
  ["POST", "/mail/emailverify"],
  ["GET", "/tags"],
  ["GET", "/tags/count/"],
  ["POST", "/pictures/page/"],
  ["GET", "/pictures/total/30"],
  ["GET", "/pictures/abc.jpg"],
  ["GET", "/collections/"],
  ["GET", "/collections/single/Uuid/xyz/"],
  ["GET", "/profiles/jane"],
  ["POST", "/profiles/jane/follow"],
];

// What stays reachable, so that an admin can log in and bring the app back
const OPEN = [
  ["POST", "/auth/login"],
  ["GET", "/auth/access"],
  ["DELETE", "/auth/logout"],
  ["POST", "/auth/code"],
  ["GET", "/auth/guest"],
  ["GET", "/admin/stats"],
  ["POST", "/admin/maintenance"],
  ["GET", "/healthcheck"],
  // The pages of the app (the app shows the maintenance page itself)
  ["GET", "/"],
  ["GET", "/tag/rope"],
  ["GET", "/collection/xyz"],
];

describe("while the app is online", () => {
  beforeEach(() =>
    maintenanceService.get.mockResolvedValue({ enabled: false }),
  );

  it.each(CLOSED)("lets %s %s through", async (method, path) => {
    const res = await call(method, path, USER);
    expect(res.status).toBe(200);
  });
});

describe("while offline for maintenance", () => {
  beforeEach(() =>
    maintenanceService.get.mockResolvedValue({
      enabled: true,
      message: "Back soon",
      since: "2026-12-09T10:00:00.000Z",
    }),
  );

  it.each(CLOSED)("answers 503 to %s %s", async (method, path) => {
    for (const who of [VISITOR, USER]) {
      const res = await call(method, path, who);
      expect(res.status).toBe(503);
      expect(res.headers.get("retry-after")).toBe("300");
      await expect(res.json()).resolves.toEqual({
        error: "Kinkograph is offline for maintenance",
        maintenance: true,
      });
    }
  });

  it.each(CLOSED)("lets an admin through %s %s", async (method, path) => {
    const res = await call(method, path, ADMIN);
    expect(res.status).toBe(200);
  });

  it.each(OPEN)("keeps %s %s open", async (method, path) => {
    const res = await call(method, path, VISITOR);
    expect(res.status).toBe(200);
  });

  it("never asks the database for an admin", async () => {
    await call("GET", "/user", ADMIN);
    expect(maintenanceService.get).not.toHaveBeenCalled();
  });

  it("tells everybody about the maintenance, and whether they can bypass it", async () => {
    const visitor = await (await call("GET", "/maintenance")).json();
    expect(visitor).toEqual({
      enabled: true,
      message: "Back soon",
      since: "2026-12-09T10:00:00.000Z",
      canBypass: false,
    });
    const user = await (await call("GET", "/maintenance", USER)).json();
    expect(user.canBypass).toBe(false);
    const admin = await (await call("GET", "/maintenance", ADMIN)).json();
    expect(admin.canBypass).toBe(true);
  });
});
