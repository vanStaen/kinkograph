/**
 * @jest-environment node
 */
import express from "express";

jest.mock("../service/profileService.js", () => ({
  profileService: {
    getProfile: jest.fn(async () => ({ isOwn: false })),
    getActivity: jest.fn(async () => []),
    getFollowing: jest.fn(async () => []),
    getFriends: jest.fn(async () => []),
    getFriendRequests: jest.fn(async () => []),
    getOwnPictures: jest.fn(async () => ({ pending: [], online: [] })),
    deleteOwnPendingPicture: jest.fn(async () => ({ deleted: true })),
    updateOwnPendingPicture: jest.fn(async () => ({ id: 12, tags: [] })),
    putOwnPictureOffline: jest.fn(async () => ({ id: 12, offline: true })),
    follow: jest.fn(async () => ({ isFollowing: true })),
    unfollow: jest.fn(async () => ({ isFollowing: false })),
    requestFriendship: jest.fn(async () => ({ friendship: "requested" })),
    removeFriendship: jest.fn(async () => ({ friendship: "none" })),
    setAvatar: jest.fn(),
    removeAvatar: jest.fn(async () => ({ avatarUrl: null })),
    setCover: jest.fn(),
    removeCover: jest.fn(async () => ({ cover: null })),
    setCoverStyle: jest.fn(async () => ({ cover: null })),
  },
}));

jest.mock("../service/collectionService.js", () => ({
  collectionService: { searchUsers: jest.fn(async () => []) },
}));

const { profileService } = require("../service/profileService.js");
const { collectionService } = require("../service/collectionService.js");
const { router } = require("./profileController.js");

// x-test-user: the id of the logged in user ("guest" for a guest)
const startApp = () => {
  const app = express();
  app.use(express.json());
  app.use((req, _, next) => {
    const user = req.headers["x-test-user"];
    req.isAuth = Boolean(user);
    req.isAdmin = false;
    req.userId = user === "guest" ? "guest" : user ? Number(user) : undefined;
    next();
  });
  app.use("/profiles", router);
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

const call = (method, path, user) =>
  fetch(`${baseUrl}${path}`, {
    method,
    headers: user ? { "x-test-user": user } : {},
  });

describe("reading a profile", () => {
  it.each([
    "/profiles/jane",
    "/profiles/jane/activity",
    "/profiles/jane/following",
    "/profiles/jane/friends",
  ])("GET %s: 401 logged out, open to guests and members", async (path) => {
    expect((await call("GET", path)).status).toBe(401);
    expect((await call("GET", path, "guest")).status).toBe(200);
    expect((await call("GET", path, "5")).status).toBe(200);
  });

  it("tells the service who looks", async () => {
    await call("GET", "/profiles/jane", "guest");
    expect(profileService.getProfile).toHaveBeenLastCalledWith(
      { userId: "guest", isMember: false },
      "jane",
    );
    await call("GET", "/profiles/jane", "5");
    expect(profileService.getProfile).toHaveBeenLastCalledWith(
      { userId: 5, isMember: true },
      "jane",
    );
  });

  it("answers the status of the service's error", async () => {
    const error = new Error("User not found");
    error.status = 404;
    profileService.getProfile.mockRejectedValueOnce(error);
    const res = await call("GET", "/profiles/nobody", "5");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "User not found" });
  });
});

describe.each([
  ["POST", "/profiles/jane/follow", "follow"],
  ["DELETE", "/profiles/jane/follow", "unfollow"],
  ["POST", "/profiles/jane/friendship", "requestFriendship"],
  ["DELETE", "/profiles/jane/friendship", "removeFriendship"],
  ["GET", "/profiles/me/pictures", "getOwnPictures"],
  ["DELETE", "/profiles/me/pictures/12", "deleteOwnPendingPicture"],
  ["PUT", "/profiles/me/pictures/12", "updateOwnPendingPicture"],
  ["POST", "/profiles/me/pictures/12/offline", "putOwnPictureOffline"],
  ["GET", "/profiles/me/requests", "getFriendRequests"],
  ["DELETE", "/profiles/me/avatar", "removeAvatar"],
  ["DELETE", "/profiles/me/cover", "removeCover"],
  ["PUT", "/profiles/me/cover", "setCoverStyle"],
])("%s %s", (method, path, action) => {
  it("needs an account: 401 logged out, 403 to a guest", async () => {
    expect((await call(method, path)).status).toBe(401);
    expect((await call(method, path, "guest")).status).toBe(403);
    expect(profileService[action]).not.toHaveBeenCalled();
  });

  it("acts as the logged in user", async () => {
    expect((await call(method, path, "5")).status).toBe(200);
    expect(profileService[action].mock.calls[0][0]).toBe(5);
  });
});

it("never takes /me/... for a username", async () => {
  await call("GET", "/profiles/me/pictures", "5");
  expect(profileService.getProfile).not.toHaveBeenCalled();
});

it("refuses an avatar upload without a picture", async () => {
  const res = await call("POST", "/profiles/me/avatar", "5");
  expect(res.status).toBe(400);
  expect(profileService.setAvatar).not.toHaveBeenCalled();
});

it("refuses a cover upload without a picture", async () => {
  const res = await call("POST", "/profiles/me/cover", "5");
  expect(res.status).toBe(400);
  expect(profileService.setCover).not.toHaveBeenCalled();
});

it("needs an account to upload a cover", async () => {
  expect((await call("POST", "/profiles/me/cover")).status).toBe(401);
  expect((await call("POST", "/profiles/me/cover", "guest")).status).toBe(403);
});

it("sets the tags and the 18+ flag of one's pending picture", async () => {
  const res = await fetch(`${baseUrl}/profiles/me/pictures/12`, {
    method: "PUT",
    headers: { "x-test-user": "5", "Content-Type": "application/json" },
    body: JSON.stringify({ tags: ["Rope", "Red"], isAdult: true }),
  });
  expect(res.status).toBe(200);
  expect(profileService.updateOwnPendingPicture).toHaveBeenCalledWith(5, 12, {
    tags: ["Rope", "Red"],
    isAdult: true,
  });
});

describe("searching users", () => {
  it("needs an account: 401 logged out, 403 to a guest", async () => {
    expect((await call("GET", "/profiles/search?search=ja")).status).toBe(401);
    expect(
      (await call("GET", "/profiles/search?search=ja", "guest")).status,
    ).toBe(403);
    expect(collectionService.searchUsers).not.toHaveBeenCalled();
  });

  it("searches as the logged in user, and is never taken for a username", async () => {
    collectionService.searchUsers.mockResolvedValueOnce([
      { id: 3, username: "jane" },
    ]);
    const res = await call("GET", "/profiles/search?search=ja", "5");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([{ id: 3, username: "jane" }]);
    expect(collectionService.searchUsers).toHaveBeenCalledWith(5, "ja");
    expect(profileService.getProfile).not.toHaveBeenCalled();
  });
});
