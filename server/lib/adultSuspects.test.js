/**
 * @jest-environment node
 */
import {
  explicitWordOf,
  findAdultSuspects,
  tagScore,
  tagStatistics,
} from "./adultSuspects.js";

const BITS = "0101".repeat(16); // 64 bits, as the stored fingerprints
const flip = (fingerprint, count) =>
  fingerprint
    .split("")
    .map((bit, index) => (index < count ? (bit === "0" ? "1" : "0") : bit))
    .join("");

const pic = (id, tags, adult = false, extra = {}) => ({
  id,
  key: `k${id}`,
  userId: 1,
  tags: JSON.stringify(tags),
  adult_content: adult,
  adult_checked: false,
  fingerprint: null,
  ...extra,
});

describe("explicitWordOf", () => {
  it("finds an explicit word in a tag, whole words only", () => {
    expect(explicitWordOf("Nude")).toBe("nude");
    expect(explicitWordOf("Nude art")).toBe("nude");
    expect(explicitWordOf("NSFW")).toBe("nsfw");
    expect(explicitWordOf("18+")).toBe("18+");
    expect(explicitWordOf("Cockatoo")).toBeNull();
    expect(explicitWordOf("Rope")).toBeNull();
  });
});

describe("tagStatistics / tagScore", () => {
  it("counts the 18+ pictures of each tag, case ignored", () => {
    const stats = tagStatistics([
      pic(1, ["Latex"], true),
      pic(2, ["latex", "Rope"], true),
      pic(3, ["Rope"]),
    ]);
    expect(stats.get("latex")).toEqual({ total: 2, adult: 2 });
    expect(stats.get("rope")).toEqual({ total: 2, adult: 1 });
  });

  it("scores only the tags mostly on 18+ pictures", () => {
    expect(tagScore({ total: 10, adult: 9 })).toBeCloseTo(0.75);
    expect(tagScore({ total: 10, adult: 5 })).toBe(0);
    expect(tagScore({ total: 1, adult: 1 })).toBe(0);
  });
});

describe("findAdultSuspects", () => {
  it("flags a picture with an explicit tag", () => {
    const [suspect, ...rest] = findAdultSuspects([pic(1, ["Rope", "Nude"])]);
    expect(rest).toEqual([]);
    expect(suspect).toMatchObject({ id: 1, key: "k1", score: 0.95 });
    expect(suspect.reasons).toEqual([
      { type: "keyword", tag: "Nude", word: "nude" },
    ]);
  });

  it("flags a picture whose tag is mostly on 18+ pictures", () => {
    const pictures = [
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((id) => pic(id, ["Latex"], true)),
      pic(9, ["Latex", "Red"]),
      pic(10, ["Red"]),
    ];
    const suspects = findAdultSuspects(pictures);
    expect(suspects.map((s) => s.id)).toEqual([9]);
    expect(suspects[0].reasons).toEqual([
      { type: "tag", tag: "Latex", adult: 8, total: 9 },
    ]);
    expect(suspects[0].score).toBeCloseTo(8 / 11, 2);
  });

  it("flags a near duplicate of an 18+ picture", () => {
    const suspects = findAdultSuspects([
      pic(1, ["Red"], true, { fingerprint: BITS }),
      pic(2, ["Blue"], false, { fingerprint: flip(BITS, 3) }),
      pic(3, ["Green"], false, { fingerprint: flip(BITS, 32) }),
    ]);
    expect(suspects.map((s) => s.id)).toEqual([2]);
    expect(suspects[0].reasons).toEqual([
      { type: "similar", id: 1, similarity: 95 },
    ]);
  });

  it("skips the 18+ pictures and the ones already checked", () => {
    expect(
      findAdultSuspects([
        pic(1, ["Nude"], true),
        pic(2, ["Nude"], false, { adult_checked: true }),
        pic(3, ["Rope"]),
      ]),
    ).toEqual([]);
  });

  it("puts the most likely first", () => {
    const pictures = [
      ...[1, 2, 3, 4].map((id) => pic(id, ["Latex"], true)),
      pic(5, ["Latex"]),
      pic(6, ["Sex"]),
    ];
    expect(findAdultSuspects(pictures).map((s) => s.id)).toEqual([6, 5]);
  });

  it("ignores unreadable tags and fingerprints", () => {
    expect(
      findAdultSuspects([
        pic(1, [], true, { fingerprint: "abc" }),
        { ...pic(2, []), tags: "not json", fingerprint: "xyz" },
      ]),
    ).toEqual([]);
  });
});
