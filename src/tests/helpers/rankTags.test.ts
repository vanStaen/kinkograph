import { rankTags } from "../../helpers/search/rankTags";

const tags = [
  { tag: "Rope", occur: 12 },
  { tag: "Shibari rope", occur: 30 },
  { tag: "Europe", occur: 50 },
  { tag: "Latex", occur: 40 },
  { tag: "Décor", occur: 3 },
];

describe("rankTags", () => {
  it("suggests the most used tags for an empty query", () => {
    expect(rankTags(tags, "", [], 3).map((t) => t.tag)).toEqual([
      "Europe",
      "Latex",
      "Shibari rope",
    ]);
  });

  it("ignores case and puts prefixes before word starts and inner matches", () => {
    expect(rankTags(tags, "ROPE").map((t) => t.tag)).toEqual([
      "Rope",
      "Shibari rope",
      "Europe",
    ]);
  });

  it("ignores accents and gives where the match starts", () => {
    expect(rankTags(tags, "deco")).toEqual([
      { tag: "Décor", occur: 3, matchIndex: 0 },
    ]);
  });

  it("leaves out the tags already selected", () => {
    expect(rankTags(tags, "rope", ["Rope"]).map((t) => t.tag)).toEqual([
      "Shibari rope",
      "Europe",
    ]);
  });
});
