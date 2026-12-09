/**
 * @jest-environment node
 */
import express from "express";

jest.mock("uuid", () => ({ v4: () => "uuid" }));
jest.mock("../service/pictureService.js", () => ({
  pictureService: {
    getManagedPictures: jest.fn(),
    bulkUpdatePictures: jest.fn(),
  },
}));
jest.mock("../../helpers/S3/uploadFileToS3.js", () => ({}));
jest.mock("../../helpers/createThumbnail.js", () => ({}));
jest.mock("../../helpers/S3/getUrlFromS3.js", () => ({
  getUrlFromS3: jest.fn(async (path) => `https://s3/${path}`),
}));

const { pictureService } = require("../service/pictureService.js");
const { router } = require("./pictureController.js");

// The request is authenticated as told by the x-test-* headers
const startApp = () => {
  const app = express();
  app.use(express.json());
  app.use((req, _, next) => {
    req.isAuth = req.headers["x-test-auth"] === "true";
    req.isAdmin = req.headers["x-test-admin"] === "true";
    req.userId = req.isAuth ? 1 : undefined;
    next();
  });
  app.use("/pictures", router);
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

const USER = { "x-test-auth": "true" };
const ADMIN = { "x-test-auth": "true", "x-test-admin": "true" };

const call = (method, path, headers, body) =>
  fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });

describe.each([
  ["GET", "/pictures/manage", undefined],
  ["PATCH", "/pictures/bulk", { ids: [1], isAdult: true }],
])("%s %s", (method, path, body) => {
  it("answers 401 when logged out, 403 to a non admin", async () => {
    expect((await call(method, path, {}, body)).status).toBe(401);
    expect((await call(method, path, USER, body)).status).toBe(403);
    expect(pictureService.getManagedPictures).not.toHaveBeenCalled();
    expect(pictureService.bulkUpdatePictures).not.toHaveBeenCalled();
  });
});

describe("GET /pictures/manage", () => {
  it("returns one page with signed thumbnails", async () => {
    pictureService.getManagedPictures.mockResolvedValue({
      pictures: [{ id: 3, key: "abc", tags: '["Rope"]' }],
      total: 120,
    });
    const res = await call(
      "GET",
      "/pictures/manage?page=3&pageSize=48&tag=Rope&withoutTag=true&adult=no&search=beach",
      ADMIN,
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      pictures: [
        { id: 3, key: "abc", tags: '["Rope"]', thumbUrl: "https://s3/1/abc_t" },
      ],
      total: 120,
      page: 3,
      pageSize: 48,
    });
    expect(pictureService.getManagedPictures).toHaveBeenCalledWith(
      { tag: "Rope", withoutTag: true, adult: "no", search: "beach" },
      48,
      96,
    );
  });

  it("caps the page size", async () => {
    pictureService.getManagedPictures.mockResolvedValue({
      pictures: [],
      total: 0,
    });
    await call("GET", "/pictures/manage?pageSize=5000", ADMIN);
    expect(pictureService.getManagedPictures).toHaveBeenCalledWith(
      expect.anything(),
      100,
      0,
    );
  });
});

describe("PATCH /pictures/bulk", () => {
  it("updates the pictures", async () => {
    pictureService.bulkUpdatePictures.mockResolvedValue([{ id: 1 }]);
    const res = await call("PATCH", "/pictures/bulk", ADMIN, {
      ids: [1, 2],
      addTags: [" Rope "],
      isAdult: false,
    });
    expect(res.status).toBe(200);
    expect(pictureService.bulkUpdatePictures).toHaveBeenCalledWith([1, 2], {
      addTags: ["Rope"],
      removeTags: [],
      isAdult: false,
    });
  });

  it.each([
    [{ ids: [] }],
    [{ ids: ["1"] }],
    [{ ids: [1], addTags: [""] }],
    [{ ids: [1], removeTags: "Rope" }],
    [{ ids: [1], isAdult: "yes" }],
  ])("refuses an invalid body %j", async (body) => {
    const res = await call("PATCH", "/pictures/bulk", ADMIN, body);
    expect(res.status).toBe(400);
    expect(pictureService.bulkUpdatePictures).not.toHaveBeenCalled();
  });
});
