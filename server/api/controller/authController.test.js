/**
 * @jest-environment node
 */
import express from "express";

jest.mock("../../helpers/loadEnv.js", () => ({}));
jest.mock("../service/authService.js", () => ({
  authService: { login: jest.fn() },
}));

const { authService } = require("../service/authService.js");
const { router } = require("./authController.js");

const startApp = () => {
  const app = express();
  app.use(express.json());
  app.use("/auth", router);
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
  authService.login.mockReset();
  authService.login.mockResolvedValue({ access: true, id: 1 });
});

const postLogin = (body) =>
  fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

describe("POST /auth/login", () => {
  it("logs in with an email and a null username", async () => {
    const res = await postLogin({
      email: "a@b.c",
      username: null,
      pwd: "secret",
      remind: true,
    });
    expect(res.status).toBe(200);
    expect(authService.login).toHaveBeenCalledWith(
      expect.anything(),
      "a@b.c",
      null,
      "secret",
      true,
    );
  });

  it("logs in with a username and a null email", async () => {
    const res = await postLogin({
      email: null,
      username: "clement",
      pwd: "secret",
      remind: false,
    });
    expect(res.status).toBe(200);
  });

  it("logs in with only a username", async () => {
    const res = await postLogin({ username: "clement", pwd: "x", remind: 1 });
    expect(res.status).toBe(200);
  });

  it("refuses a login with neither email nor username", async () => {
    const res = await postLogin({ email: null, pwd: "x", remind: true });
    expect(res.status).toBe(403);
    expect(authService.login).not.toHaveBeenCalled();
  });

  it("refuses a username that is not a string", async () => {
    const res = await postLogin({ username: 42, pwd: "x", remind: true });
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.result.error).toMatch("'username' must be a string");
  });
});
