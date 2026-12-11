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
      countArchived: jest.fn(),
      deleteArchivedOlderThan: jest.fn(),
    },
  };
});

// Tested in adminEmailsController.test.js
jest.mock("./adminEmailsController.js", () => ({
  router: require("express").Router(),
}));
jest.mock("../service/maintenanceService.js", () => ({
  maintenanceService: { set: jest.fn() },
}));
jest.mock("../service/backupService.js", () => ({
  backupService: {
    list: jest.fn(),
    create: jest.fn(),
    restore: jest.fn(),
    remove: jest.fn(),
  },
}));

jest.mock("../service/contactService.js", () => {
  class ContactError extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  }
  return {
    ContactError,
    contactService: {
      getAdminThreads: jest.fn(),
      markThreadAsRead: jest.fn(),
      setThreadResolved: jest.fn(),
      reply: jest.fn(),
      editMessage: jest.fn(),
      deleteMessage: jest.fn(),
    },
  };
});

const { adminService, AdminError } = require("../service/adminService.js");
const { maintenanceService } = require("../service/maintenanceService.js");
const { backupService } = require("../service/backupService.js");
const {
  contactService,
  ContactError,
} = require("../service/contactService.js");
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

const services = () => [
  adminService,
  maintenanceService,
  backupService,
  contactService,
];

beforeEach(() => {
  services().forEach((service) =>
    Object.values(service).forEach((f) => f.mockReset()),
  );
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
  ["POST", "/admin/maintenance", { enabled: true }],
  ["GET", "/admin/archived-users", undefined],
  ["DELETE", "/admin/archived-users?days=30", undefined],
  ["GET", "/admin/backups", undefined],
  ["POST", "/admin/backups", undefined],
  ["POST", "/admin/backups/restore", { key: "kinkograph/a.json" }],
  ["DELETE", "/admin/backups", { key: "kinkograph/a.json" }],
  ["GET", "/admin/contact", undefined],
  ["POST", "/admin/contact/read", { key: "user-5" }],
  ["POST", "/admin/contact/resolve", { key: "user-5", resolved: true }],
  ["POST", "/admin/contact/reply", { userId: 5, text: "Hi" }],
  ["PATCH", "/admin/contact/messages/3", { text: "Hi" }],
  ["DELETE", "/admin/contact/messages/3", undefined],
])("%s %s", (method, path, body) => {
  it("answers 401 when logged out", async () => {
    const res = await call(method, path, LOGGED_OUT, body);
    expect(res.status).toBe(401);
  });

  it("answers 403 to a user who is not an admin", async () => {
    const res = await call(method, path, USER, body);
    expect(res.status).toBe(403);
    services().forEach((service) =>
      Object.values(service).forEach((f) => expect(f).not.toHaveBeenCalled()),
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

  it("counts the archived accounts", async () => {
    const counts = { total: 2, counts: { 30: 1, 60: 1, 120: 0, 365: 0 } };
    adminService.countArchived.mockResolvedValue(counts);
    const res = await call("GET", "/admin/archived-users", ADMIN);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual(counts);
  });

  it("deletes the old archived accounts, as the admin making the request", async () => {
    const result = { days: 60, deleted: 1, failed: [] };
    adminService.deleteArchivedOlderThan.mockResolvedValue(result);
    const res = await call("DELETE", "/admin/archived-users?days=60", ADMIN);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual(result);
    expect(adminService.deleteArchivedOlderThan).toHaveBeenCalledWith(1, 60);
  });

  it("answers 400 to an age that is not offered", async () => {
    adminService.deleteArchivedOlderThan.mockRejectedValue(
      new AdminError("'days' must be one of 30, 60, 120, 365", 400),
    );
    const res = await call("DELETE", "/admin/archived-users?days=7", ADMIN);
    expect(res.status).toBe(400);
  });

  it("lists the backups", async () => {
    backupService.list.mockResolvedValue([{ key: "kinkograph/a.json" }]);
    const res = await call("GET", "/admin/backups", ADMIN);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      backups: [{ key: "kinkograph/a.json" }],
    });
  });

  it("saves a backup", async () => {
    backupService.create.mockResolvedValue({ key: "kinkograph/b.json" });
    const res = await call("POST", "/admin/backups", ADMIN);
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ key: "kinkograph/b.json" });
  });

  it("restores and deletes the backup sent", async () => {
    backupService.restore.mockResolvedValue({ key: "kinkograph/a.json" });
    backupService.remove.mockResolvedValue({ key: "kinkograph/a.json" });
    const body = { key: "kinkograph/a.json" };
    expect(
      (await call("POST", "/admin/backups/restore", ADMIN, body)).status,
    ).toBe(200);
    expect(backupService.restore).toHaveBeenCalledWith("kinkograph/a.json");
    expect((await call("DELETE", "/admin/backups", ADMIN, body)).status).toBe(
      200,
    );
    expect(backupService.remove).toHaveBeenCalledWith("kinkograph/a.json");
  });

  it("tells the admin why a backup failed (409 while busy, S3's refusal)", async () => {
    backupService.create.mockRejectedValue(
      Object.assign(new Error("A backup or a restore is already running"), {
        status: 409,
      }),
    );
    expect((await call("POST", "/admin/backups", ADMIN)).status).toBe(409);

    backupService.create.mockRejectedValue(
      Object.assign(new Error("The backup bucket refused: AccessDenied"), {
        status: 502,
        expose: true,
      }),
    );
    const res = await call("POST", "/admin/backups", ADMIN);
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({
      error: "The backup bucket refused: AccessDenied",
    });
  });

  it("puts the app offline for maintenance", async () => {
    const state = { enabled: true, message: "Soon", since: "x" };
    maintenanceService.set.mockResolvedValue(state);
    const res = await call("POST", "/admin/maintenance", ADMIN, {
      enabled: true,
      message: "Soon",
    });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual(state);
    expect(maintenanceService.set).toHaveBeenCalledWith({
      enabled: true,
      message: "Soon",
    });
  });

  it("answers 400 to an invalid maintenance change", async () => {
    maintenanceService.set.mockRejectedValue(
      Object.assign(new Error("'enabled' must be true or false"), {
        status: 400,
      }),
    );
    const res = await call("POST", "/admin/maintenance", ADMIN, {});
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({
      error: "'enabled' must be true or false",
    });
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

describe("contact, as an admin", () => {
  it("lists the threads", async () => {
    contactService.getAdminThreads.mockResolvedValue({
      threads: [],
      unreadCount: 0,
    });
    const res = await call("GET", "/admin/contact", ADMIN);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ threads: [], unreadCount: 0 });
  });

  it("marks a thread as read", async () => {
    const res = await call("POST", "/admin/contact/read", ADMIN, {
      key: "user-5",
    });
    expect(res.status).toBe(200);
    expect(contactService.markThreadAsRead).toHaveBeenCalledWith("user-5");
  });

  it("resolves a thread", async () => {
    contactService.setThreadResolved.mockResolvedValue({
      key: "user-5",
      resolved: true,
    });
    const res = await call("POST", "/admin/contact/resolve", ADMIN, {
      key: "user-5",
      resolved: true,
    });
    expect(res.status).toBe(200);
    expect(contactService.setThreadResolved).toHaveBeenCalledWith(
      "user-5",
      true,
    );
  });

  it("answers a member", async () => {
    contactService.reply.mockResolvedValue({ message: { id: 1 } });
    const res = await call("POST", "/admin/contact/reply", ADMIN, {
      userId: 5,
      text: "Hi",
    });
    expect(res.status).toBe(201);
    expect(contactService.reply).toHaveBeenCalledWith(5, "Hi");
  });

  it("edits an answer of the team", async () => {
    contactService.editMessage.mockResolvedValue({
      message: { id: 3, text: "Hello" },
    });
    const res = await call("PATCH", "/admin/contact/messages/3", ADMIN, {
      text: "Hello",
    });
    expect(res.status).toBe(200);
    expect(contactService.editMessage).toHaveBeenCalledWith("3", "Hello");
  });

  it("deletes an answer of the team", async () => {
    contactService.deleteMessage.mockResolvedValue(true);
    const res = await call("DELETE", "/admin/contact/messages/3", ADMIN);
    expect(res.status).toBe(200);
    expect(contactService.deleteMessage).toHaveBeenCalledWith("3");
  });

  it("refuses to change a message of a member", async () => {
    contactService.deleteMessage.mockRejectedValue(
      new ContactError(403, "Only the answers of the team can be changed"),
    );
    const res = await call("DELETE", "/admin/contact/messages/2", ADMIN);
    expect(res.status).toBe(403);
  });

  it("answers the status of a contact error", async () => {
    contactService.reply.mockRejectedValue(
      new ContactError(404, "User not found"),
    );
    const res = await call("POST", "/admin/contact/reply", ADMIN, {
      userId: 9,
      text: "Hi",
    });
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "User not found" });
  });
});

it("still serves the admin page itself", async () => {
  const res = await call("GET", "/admin", LOGGED_OUT);
  expect(res.status).toBe(200);
  await expect(res.text()).resolves.toBe("spa");
});
