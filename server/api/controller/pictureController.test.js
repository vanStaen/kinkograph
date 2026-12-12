/**
 * @jest-environment node
 */
import express from "express";

jest.mock("uuid", () => ({ v4: () => "uuid" }));
jest.mock("../service/pictureService.js", () => ({
  pictureService: {
    getManagedPictures: jest.fn(),
    bulkUpdatePictures: jest.fn(),
    getAdultSuspects: jest.fn(),
    markAdultChecked: jest.fn(),
    countPendingPicturesOf: jest.fn(),
    addPicture: jest.fn(),
    getPictureById: jest.fn(),
    getPictureByKey: jest.fn(),
    getPicturesByKeys: jest.fn(async () => []),
    patchPictureById: jest.fn(),
    deletePicture: jest.fn(),
    hasPictureWithFingerprint: jest.fn(),
  },
}));
jest.mock("../../helpers/createFingerPrintImage.js", () => ({
  createFingerPrintImage: jest.fn(async () => "fingerprint"),
}));
jest.mock("../service/settingsService.js", () => ({
  settingsService: {
    contentFilterOf: jest.fn(async () => null),
    profilSettingsOf: jest.fn(async () => ({
      stripMetadata: true,
      defaultAdult: true,
    })),
  },
}));
jest.mock("../service/notificationService.js", () => ({
  notificationService: { pictureReviewed: jest.fn() },
}));
jest.mock("../../models/User.js", () => ({ User: { findOne: jest.fn() } }));
jest.mock("../../helpers/S3/uploadFileToS3.js", () => ({
  uploadFileToS3: jest.fn(),
}));
jest.mock("../../helpers/createThumbnail.js", () => ({
  createThumbnail: jest.fn(async () => ({
    buffer: Buffer.from("t"),
    mimetype: "image/jpeg",
  })),
  createBlurred: jest.fn(async () => ({
    buffer: Buffer.from("b"),
    mimetype: "image/jpeg",
  })),
}));
jest.mock("../../helpers/blurredPicture.js", () => ({
  ensureBlurred: jest.fn(),
}));
jest.mock("buffer-image-size", () => () => ({ width: 4, height: 3 }));
jest.mock("../../helpers/S3/getUrlFromS3.js", () => ({
  getUrlFromS3: jest.fn(async (path) => `https://s3/${path}`),
}));

const { pictureService } = require("../service/pictureService.js");
const { settingsService } = require("../service/settingsService.js");
const { uploadFileToS3 } = require("../../helpers/S3/uploadFileToS3.js");
const { getUrlFromS3 } = require("../../helpers/S3/getUrlFromS3.js");
const { ensureBlurred } = require("../../helpers/blurredPicture.js");
const {
  router,
  MAX_PENDING_PICTURES_PER_USER,
} = require("./pictureController.js");

// The request is authenticated as told by the x-test-* headers
const startApp = () => {
  const app = express();
  app.use(express.json());
  app.use((req, _, next) => {
    req.isAuth = req.headers["x-test-auth"] === "true";
    req.isAdmin = req.headers["x-test-admin"] === "true";
    req.userId = req.isAuth ? (req.headers["x-test-user"] ?? 1) : undefined;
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
  ["GET", "/pictures/adult-suspects", undefined],
  ["PATCH", "/pictures/adult-suspects/checked", { ids: [1] }],
])("%s %s", (method, path, body) => {
  it("answers 401 when logged out, 403 to a non admin", async () => {
    expect((await call(method, path, {}, body)).status).toBe(401);
    expect((await call(method, path, USER, body)).status).toBe(403);
    expect(pictureService.getManagedPictures).not.toHaveBeenCalled();
    expect(pictureService.bulkUpdatePictures).not.toHaveBeenCalled();
    expect(pictureService.getAdultSuspects).not.toHaveBeenCalled();
    expect(pictureService.markAdultChecked).not.toHaveBeenCalled();
  });
});

describe("POST /pictures/url", () => {
  const GUEST = { "x-test-auth": "true", "x-test-user": "guest" };
  const adult = { id: 1, key: "abc", userId: 7, adult_content: true };
  const safe = { id: 2, key: "def", userId: 7, adult_content: false };
  const askUrl = (headers, path) =>
    call("POST", "/pictures/url", headers, { path, bucket: "photos" });

  it("looks the picture up by the key in the path", async () => {
    await askUrl(USER, "7/abc_t");
    expect(pictureService.getPicturesByKeys).toHaveBeenCalledWith([
      "abc_t",
      "abc",
    ]);
  });

  it.each([
    ["a guest", GUEST],
    ["a logged out visitor", {}],
  ])(
    "only gives %s the blurred version of an 18+ picture",
    async (_, headers) => {
      pictureService.getPicturesByKeys.mockResolvedValue([adult]);
      for (const path of ["7/abc_t", "7/abc"]) {
        expect((await askUrl(headers, path)).status).toBe(403);
      }
      expect(getUrlFromS3).not.toHaveBeenCalled();

      const res = await askUrl(headers, "7/abc_b");
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ url: "https://s3/7/abc_b" });
      expect(ensureBlurred).toHaveBeenCalledWith(adult);
    },
  );

  it("gives a guest the pictures that are not 18+", async () => {
    pictureService.getPicturesByKeys.mockResolvedValue([safe]);
    expect((await askUrl(GUEST, "7/def_t")).status).toBe(200);
    expect(ensureBlurred).not.toHaveBeenCalled();
  });

  it("gives a guest nothing that is not the file of a known picture", async () => {
    pictureService.getPicturesByKeys.mockResolvedValue([]);
    expect((await askUrl(GUEST, "7/unknown_t")).status).toBe(403);
  });

  it("gives a user every file of an 18+ picture", async () => {
    pictureService.getPicturesByKeys.mockResolvedValue([adult]);
    expect((await askUrl(USER, "7/abc_t")).status).toBe(200);
    expect((await askUrl(USER, "7/abc")).status).toBe(200);
    expect(ensureBlurred).not.toHaveBeenCalled();
  });
});

describe("GET /pictures/adult-suspects", () => {
  it("returns the suggested pictures with signed thumbnails", async () => {
    const reasons = [{ type: "keyword", tag: "Nude", word: "nude" }];
    pictureService.getAdultSuspects.mockResolvedValue([
      { id: 4, key: "abc", userId: 7, score: 0.95, reasons },
    ]);
    const res = await call("GET", "/pictures/adult-suspects", ADMIN);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      pictures: [
        {
          id: 4,
          key: "abc",
          userId: 7,
          score: 0.95,
          reasons,
          thumbUrl: "https://s3/7/abc_t",
        },
      ],
      total: 1,
      page: 1,
      pageSize: 48,
    });
  });

  it("returns one page, and signs only its thumbnails", async () => {
    pictureService.getAdultSuspects.mockResolvedValue(
      Array.from({ length: 30 }, (_, i) => ({
        id: 100 - i,
        key: `k${i}`,
        userId: 1,
        score: 0.9,
        reasons: [],
      })),
    );
    const res = await call(
      "GET",
      "/pictures/adult-suspects?page=2&pageSize=12",
      ADMIN,
    );
    const body = await res.json();
    expect(body.total).toBe(30);
    expect(body.pictures.map((p) => p.id)).toEqual(
      Array.from({ length: 12 }, (_, i) => 88 - i),
    );
    expect(getUrlFromS3).toHaveBeenCalledTimes(12);
  });
});

describe("PATCH /pictures/adult-suspects/checked", () => {
  it("marks the pictures as checked (not 18+)", async () => {
    pictureService.markAdultChecked.mockResolvedValue(2);
    const res = await call("PATCH", "/pictures/adult-suspects/checked", ADMIN, {
      ids: [1, 2],
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ updated: 2 });
    expect(pictureService.markAdultChecked).toHaveBeenCalledWith([1, 2]);
  });

  it.each([[{}], [{ ids: [] }], [{ ids: ["1"] }]])(
    "refuses an invalid body %j",
    async (body) => {
      const res = await call(
        "PATCH",
        "/pictures/adult-suspects/checked",
        ADMIN,
        body,
      );
      expect(res.status).toBe(400);
      expect(pictureService.markAdultChecked).not.toHaveBeenCalled();
    },
  );
});

describe("GET /pictures/manage", () => {
  it("returns one page with signed thumbnails", async () => {
    pictureService.getManagedPictures.mockResolvedValue({
      pictures: [{ id: 3, key: "abc", tags: '["Rope"]' }],
      total: 120,
    });
    const res = await call(
      "GET",
      "/pictures/manage?page=3&pageSize=48&tag=Rope&adult=no&id=%2342",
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
      { tag: "Rope", adult: "no", id: 42 },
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

describe("POST /pictures (upload)", () => {
  const upload = (headers) => {
    const body = new FormData();
    body.append(
      "file",
      new Blob([Buffer.from("img")], { type: "image/jpeg" }),
      "photo.jpg",
    );
    return fetch(`${baseUrl}/pictures`, { method: "POST", headers, body });
  };

  it("needs an account: 401 logged out, 403 to a guest", async () => {
    expect((await upload({})).status).toBe(401);
    expect(
      (await upload({ "x-test-auth": "true", "x-test-user": "guest" })).status,
    ).toBe(403);
    expect(pictureService.addPicture).not.toHaveBeenCalled();
  });

  it("stores the picture of a user in their folder, for moderation", async () => {
    pictureService.countPendingPicturesOf.mockResolvedValue(0);
    const res = await upload({ "x-test-auth": "true", "x-test-user": "7" });
    expect(res.status).toBe(200);
    expect(uploadFileToS3).toHaveBeenCalledWith(
      "uuid",
      expect.anything(),
      "photos",
      "7",
    );
    // With its thumbnail and its blurred version
    for (const key of ["uuid_t", "uuid_b"]) {
      expect(uploadFileToS3).toHaveBeenCalledWith(
        key,
        expect.anything(),
        "photos",
        "7",
      );
    }
    expect(pictureService.addPicture).toHaveBeenCalledWith(
      "photo",
      "jpeg",
      "uuid",
      4,
      3,
      expect.any(Buffer),
      "7",
      // The default of the uploader's settings
      true,
      // No duplicate check (not in the settings): computed when saved
      undefined,
    );
  });

  describe("with the duplicates warning on (settings)", () => {
    const uploadWith = (fields = {}) => {
      const body = new FormData();
      Object.entries(fields).forEach(([key, value]) => body.append(key, value));
      body.append(
        "file",
        new Blob([Buffer.from("img")], { type: "image/jpeg" }),
        "photo.jpg",
      );
      return fetch(`${baseUrl}/pictures`, {
        method: "POST",
        headers: { "x-test-auth": "true", "x-test-user": "7" },
        body,
      });
    };

    beforeEach(() => {
      pictureService.countPendingPicturesOf.mockResolvedValue(0);
      settingsService.profilSettingsOf.mockResolvedValueOnce({
        stripMetadata: true,
        defaultAdult: true,
        warnDuplicates: true,
      });
    });

    it("refuses a picture already in kinkograph with a 409", async () => {
      pictureService.hasPictureWithFingerprint.mockResolvedValue(true);
      const res = await uploadWith();
      expect(res.status).toBe(409);
      expect(await res.json()).toMatchObject({ duplicate: true });
      expect(pictureService.hasPictureWithFingerprint).toHaveBeenCalledWith(
        "fingerprint",
      );
      expect(uploadFileToS3).not.toHaveBeenCalled();
      expect(pictureService.addPicture).not.toHaveBeenCalled();
    });

    it("saves a new picture with the fingerprint it computed", async () => {
      pictureService.hasPictureWithFingerprint.mockResolvedValue(false);
      const res = await uploadWith();
      expect(res.status).toBe(200);
      expect(pictureService.addPicture.mock.calls[0][8]).toBe("fingerprint");
    });

    it("uploads a duplicate the uploader wants anyway", async () => {
      const res = await uploadWith({ allowDuplicate: "true" });
      expect(res.status).toBe(200);
      expect(pictureService.hasPictureWithFingerprint).not.toHaveBeenCalled();
      expect(pictureService.addPicture).toHaveBeenCalled();
    });
  });

  it("refuses more pictures from a user with too many waiting", async () => {
    pictureService.countPendingPicturesOf.mockResolvedValue(
      MAX_PENDING_PICTURES_PER_USER,
    );
    const res = await upload({ "x-test-auth": "true", "x-test-user": "7" });
    expect(res.status).toBe(429);
    expect(pictureService.addPicture).not.toHaveBeenCalled();
  });

  it("has no limit for an admin", async () => {
    const res = await upload(ADMIN);
    expect(res.status).toBe(200);
    expect(pictureService.countPendingPicturesOf).not.toHaveBeenCalled();
  });
});

describe("moderation emails", () => {
  const { notificationService } = require("../service/notificationService.js");

  it("tells the uploader when their picture goes online", async () => {
    pictureService.getPictureById.mockResolvedValue({
      id: 4,
      userId: 7,
      tags_missing: true,
      adult_content: false,
    });
    const res = await call("PATCH", "/pictures/4", ADMIN, { tags: '["Rope"]' });
    expect(res.status).toBe(201);
    expect(notificationService.pictureReviewed).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4, userId: 7, tags: '["Rope"]' }),
      true,
    );
  });

  it("does not tell anything when the tags of an online picture change", async () => {
    pictureService.getPictureById.mockResolvedValue({
      id: 4,
      userId: 7,
      tags_missing: false,
    });
    await call("PATCH", "/pictures/4", ADMIN, { tags: '["Rope"]' });
    expect(notificationService.pictureReviewed).not.toHaveBeenCalled();
  });

  it("tells the uploader when their waiting picture is refused", async () => {
    pictureService.getPictureByKey.mockResolvedValue({
      id: 4,
      userId: 7,
      tags_missing: true,
    });
    const res = await call("DELETE", "/pictures/abc", ADMIN);
    expect(res.status).toBe(200);
    expect(notificationService.pictureReviewed).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4 }),
      false,
    );
  });
});

describe("GET /pictures/credit/:id", () => {
  const { User } = require("../../models/User.js");

  it.each([
    ['{"credit":true}', "jane"],
    ["{}", "jane"],
    ['{"credit":false}', null],
  ])("with the settings %s credits %p", async (profilSettings, expected) => {
    pictureService.getPictureById.mockResolvedValue({
      id: 4,
      userId: 7,
      tags_missing: false,
    });
    User.findOne.mockResolvedValue({ id: 7, username: "jane", profilSettings });
    const res = await call("GET", "/pictures/credit/4", USER);
    expect(await res.json()).toEqual({ username: expected });
  });
});
