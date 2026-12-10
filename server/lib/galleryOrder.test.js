/**
 * @jest-environment node
 */
// uuid v14 (used by sequelize) is ESM only
jest.mock("uuid", () => ({ v4: () => "uuid" }));

const {
  galleryOrder,
  toRandomSeed,
  MAX_RANDOM_SEED,
} = require("./galleryOrder.js");

describe("galleryOrder", () => {
  it("puts the newest first by default", () => {
    expect(galleryOrder("newest")).toEqual([["id", "DESC"]]);
    expect(galleryOrder(undefined)).toEqual([["id", "DESC"]]);
  });

  it("puts the oldest first", () => {
    expect(galleryOrder("oldest")).toEqual([["id", "ASC"]]);
  });

  it("shuffles the same way for the same seed", () => {
    const [[shuffle], tieBreak] = galleryOrder("random", 42);
    expect(shuffle.val).toBe(`md5(CAST("id" AS TEXT) || '-42')`);
    expect(tieBreak).toEqual(["id", "DESC"]);
  });

  it("never puts anything but a whole number in the SQL", () => {
    const [[shuffle]] = galleryOrder("random", "1'); DROP TABLE users; --");
    expect(shuffle.val).toBe(`md5(CAST("id" AS TEXT) || '-0')`);
  });
});

describe("toRandomSeed", () => {
  it.each([
    [7, 7],
    ["12", 12],
    [-1, 0],
    [1.5, 0],
    [MAX_RANDOM_SEED + 1, 0],
    [null, 0],
  ])("%p -> %p", (value, expected) => {
    expect(toRandomSeed(value)).toBe(expected);
  });
});
