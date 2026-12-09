/**
 * @jest-environment node
 */
import express from "express";

jest.mock("../service/emailTemplateService.js", () => {
  class EmailTemplateError extends Error {
    constructor(message, status = 400) {
      super(message);
      this.status = status;
    }
  }
  return {
    EmailTemplateError,
    emailTemplateService: {
      listTemplates: jest.fn(),
      getTemplate: jest.fn(),
      saveTemplate: jest.fn(),
      resetTemplate: jest.fn(),
      renderSample: jest.fn(),
    },
  };
});
jest.mock("../service/mailService.js", () => {
  class MailError extends Error {
    constructor(message, status = 502) {
      super(message);
      this.status = status;
    }
  }
  return { MailError, mailService: { sendTest: jest.fn() } };
});
jest.mock("../../models/User.js", () => ({ User: { findByPk: jest.fn() } }));

const {
  emailTemplateService,
  EmailTemplateError,
} = require("../service/emailTemplateService.js");
const { mailService, MailError } = require("../service/mailService.js");
const { User } = require("../../models/User.js");
const { router } = require("./adminEmailsController.js");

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
  app.use("/admin/emails", router);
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
  Object.values(emailTemplateService).forEach((f) => f.mockReset());
  mailService.sendTest.mockReset();
  User.findByPk.mockReset();
});

const LOGGED_OUT = {};
const USER = { "x-test-auth": "true" };
const ADMIN = { "x-test-auth": "true", "x-test-admin": "true" };
const DRAFT = { subject: "Hi {{username}}", html: "<p>{{link}}</p>" };

const call = (method, path, headers, body) =>
  fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });

describe.each([
  ["GET", "/admin/emails", undefined],
  ["GET", "/admin/emails/passwordRecovery", undefined],
  ["PUT", "/admin/emails/passwordRecovery", DRAFT],
  ["DELETE", "/admin/emails/passwordRecovery", undefined],
  ["POST", "/admin/emails/passwordRecovery/preview", DRAFT],
  ["POST", "/admin/emails/passwordRecovery/test", DRAFT],
])("%s %s", (method, path, body) => {
  it("answers 401 when logged out", async () => {
    const res = await call(method, path, LOGGED_OUT, body);
    expect(res.status).toBe(401);
  });

  it("answers 403 to a user who is not an admin", async () => {
    const res = await call(method, path, USER, body);
    expect(res.status).toBe(403);
    Object.values(emailTemplateService).forEach((f) =>
      expect(f).not.toHaveBeenCalled(),
    );
    expect(mailService.sendTest).not.toHaveBeenCalled();
  });
});

describe("as an admin", () => {
  it("lists the templates", async () => {
    emailTemplateService.listTemplates.mockResolvedValue([{ key: "a" }]);
    const res = await call("GET", "/admin/emails", ADMIN);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ key: "a" }]);
  });

  it("saves a template", async () => {
    emailTemplateService.saveTemplate.mockResolvedValue({ key: "x" });
    const res = await call(
      "PUT",
      "/admin/emails/passwordRecovery",
      ADMIN,
      DRAFT,
    );
    expect(res.status).toBe(200);
    expect(emailTemplateService.saveTemplate).toHaveBeenCalledWith(
      "passwordRecovery",
      DRAFT,
    );
  });

  it("resets a template", async () => {
    emailTemplateService.resetTemplate.mockResolvedValue({ key: "x" });
    const res = await call("DELETE", "/admin/emails/passwordRecovery", ADMIN);
    expect(res.status).toBe(200);
    expect(emailTemplateService.resetTemplate).toHaveBeenCalledWith(
      "passwordRecovery",
    );
  });

  it("answers with the status of a refusal", async () => {
    emailTemplateService.getTemplate.mockRejectedValue(
      new EmailTemplateError("Unknown email template: nope", 404),
    );
    const res = await call("GET", "/admin/emails/nope", ADMIN);
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({
      error: "Unknown email template: nope",
    });
  });

  it("renders a preview", async () => {
    emailTemplateService.renderSample.mockReturnValue({
      subject: "Hi jane",
      html: "<p>x</p>",
    });
    const res = await call(
      "POST",
      "/admin/emails/passwordRecovery/preview",
      ADMIN,
      DRAFT,
    );
    await expect(res.json()).resolves.toEqual({
      subject: "Hi jane",
      html: "<p>x</p>",
    });
  });

  it("sends the test to the admin's own email", async () => {
    User.findByPk.mockResolvedValue({ email: "admin@example.com" });
    mailService.sendTest.mockResolvedValue(true);
    const res = await call(
      "POST",
      "/admin/emails/passwordRecovery/test",
      ADMIN,
      { ...DRAFT, to: "someone@else.com" },
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      sent: true,
      to: "admin@example.com",
    });
    expect(User.findByPk).toHaveBeenCalledWith(1, expect.anything());
    expect(mailService.sendTest).toHaveBeenCalledWith(
      "admin@example.com",
      "passwordRecovery",
      expect.objectContaining(DRAFT),
    );
  });

  it("answers 502 with the reason when the test could not be sent", async () => {
    User.findByPk.mockResolvedValue({ email: "admin@example.com" });
    mailService.sendTest.mockRejectedValue(
      new MailError("SendGrid refused the API key (401)"),
    );
    const res = await call(
      "POST",
      "/admin/emails/passwordRecovery/test",
      ADMIN,
      DRAFT,
    );
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({
      error: "SendGrid refused the API key (401)",
    });
  });

  it("sends no test for an invalid draft", async () => {
    emailTemplateService.renderSample.mockImplementation(() => {
      throw new EmailTemplateError("Please provide a subject!");
    });
    const res = await call(
      "POST",
      "/admin/emails/passwordRecovery/test",
      ADMIN,
      { html: "x" },
    );
    expect(res.status).toBe(400);
    expect(mailService.sendTest).not.toHaveBeenCalled();
  });
});
