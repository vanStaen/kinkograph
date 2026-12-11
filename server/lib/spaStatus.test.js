import accepts from "accepts";

import { getSpaStatus, wantsAppPage } from "./spaStatus.js";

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

describe("wantsAppPage", () => {
  // What express gives: the method, the path, and req.accepts (made by
  // the "accepts" package, as express does, from the Accept header)
  const request = (method, path, accept) => {
    const req = { method, path, headers: accept ? { accept } : {} };
    req.accepts = (types) => accepts(req).types(types);
    return req;
  };
  const BROWSER =
    "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";

  it.each(["/collections", "/collections/"])(
    "gives the app to a browser loading %s",
    (path) => {
      expect(wantsAppPage(request("GET", path, BROWSER))).toBe(true);
    },
  );

  it.each([
    ["GET", "/collections", undefined],
    ["GET", "/collections/", "*/*"],
    ["GET", "/collections", "application/json"],
    ["POST", "/collections", "text/html"],
    ["GET", "/collections/single/id/9", "text/html"],
    ["GET", "/tags", "text/html"],
  ])("leaves %s %s (Accept %s) to the API", (method, path, accept) => {
    expect(wantsAppPage(request(method, path, accept))).toBe(false);
  });
});
