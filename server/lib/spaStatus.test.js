import { getSpaStatus } from "./spaStatus.js";

describe("getSpaStatus", () => {
  it.each([
    "/",
    "/admin",
    "/admin/",
    "/settings",
    "/some-picture-key",
    "/tag/rope",
    "/recoverpwd/abc",
    "/emailverify/abc/",
    "/profile",
    "/profile/jane",
    "/email-preferences/abc.def",
  ])("is 200 for %s", (path) => {
    expect(getSpaStatus(path)).toBe(200);
  });

  it.each([
    "/foo/bar",
    "/tag/rope/extra",
    "/collection/7c9e6679-7425-40de-944b-e07fc1f90ae7",
    "/admin/users",
    "/a/b/c",
    "/profile/jane/x",
  ])("is 404 for %s", (path) => {
    expect(getSpaStatus(path)).toBe(404);
  });
});
