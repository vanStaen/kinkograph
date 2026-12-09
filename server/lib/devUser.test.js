/**
 * @jest-environment node
 */
import fs from "fs";
import os from "os";
import path from "path";

import {
  defaultDevUserId,
  devUserFile,
  getDevUserId,
  setDevUserId,
} from "./devUser.js";

let dir;

beforeEach(() => {
  // A file of this test only: never the one of a running dev server
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "kg-devuser-"));
  process.env.DEV_USER_FILE = path.join(dir, "dev-user.json");
  delete process.env.DEV_USER_ID;
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  delete process.env.DEV_USER_FILE;
  delete process.env.DEV_USER_ID;
});

describe("dev user", () => {
  it("is kept in the temp directory by default", () => {
    delete process.env.DEV_USER_FILE;
    expect(devUserFile()).toBe(
      path.join(os.tmpdir(), "kinkograph-dev-user.json"),
    );
  });

  it("is the user 1 without a choice", () => {
    expect(getDevUserId()).toBe(1);
  });

  it("falls back to DEV_USER_ID", () => {
    process.env.DEV_USER_ID = "5";
    expect(defaultDevUserId()).toBe(5);
    expect(getDevUserId()).toBe(5);
  });

  it("ignores an invalid DEV_USER_ID", () => {
    process.env.DEV_USER_ID = "abc";
    expect(getDevUserId()).toBe(1);
  });

  it("can be chosen, and the choice survives a restart (in the file)", () => {
    process.env.DEV_USER_ID = "5";
    expect(setDevUserId(7)).toBe(7);
    expect(getDevUserId()).toBe(7);
    expect(JSON.parse(fs.readFileSync(devUserFile(), "utf8"))).toEqual({
      userId: 7,
    });
  });

  it("refuses an invalid id", () => {
    expect(() => setDevUserId("abc")).toThrow("Invalid user id");
    expect(() => setDevUserId(0)).toThrow();
    expect(() => setDevUserId(-3)).toThrow();
    expect(fs.existsSync(devUserFile())).toBe(false);
  });

  it("ignores an unreadable or invalid file", () => {
    fs.writeFileSync(devUserFile(), "not json");
    expect(getDevUserId()).toBe(1);
    fs.writeFileSync(devUserFile(), '{"userId":"0"}');
    expect(getDevUserId()).toBe(1);
  });
});
