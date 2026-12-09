jest.mock("../../store/calls/postTag", () => ({
  postTag: jest.fn().mockResolvedValue({ value: "success" }),
}));
jest.mock("../../store/calls/patchPicture", () => ({
  patchPicture: jest.fn().mockResolvedValue(null),
}));

import {
  normalizeTags,
  parsePictureTags,
  savePictureTags,
} from "../../helpers/upload/saveTags";
import { postTag } from "../../store/calls/postTag";
import { patchPicture } from "../../store/calls/patchPicture";

describe("normalizeTags", () => {
  it("trims, capitalizes and removes empty or duplicate tags", () => {
    expect(
      normalizeTags([" rope", "Rope", "", "  ", "latex", "LATEX"]),
    ).toEqual(["Rope", "Latex"]);
  });
});

describe("parsePictureTags", () => {
  it("reads the JSON array stored in the db", () => {
    expect(parsePictureTags('["Rope","Latex"]')).toEqual(["Rope", "Latex"]);
    expect(parsePictureTags(null)).toEqual([]);
    expect(parsePictureTags("not json")).toEqual([]);
  });
});

describe("savePictureTags", () => {
  beforeEach(() => jest.clearAllMocks());

  it("creates only the unknown tags, then saves the picture", async () => {
    const known = new Set(["rope"]);
    const saved = await savePictureTags(7, ["rope", "latex"], known);

    expect(saved).toEqual(["Rope", "Latex"]);
    expect(postTag).toHaveBeenCalledTimes(1);
    expect(postTag).toHaveBeenCalledWith("Latex");
    expect(known.has("latex")).toBe(true);
    expect(patchPicture).toHaveBeenCalledWith(["Rope", "Latex"], 7);
  });

  it("refuses a picture without tags", async () => {
    await expect(savePictureTags(7, [" "], new Set())).rejects.toThrow();
    expect(patchPicture).not.toHaveBeenCalled();
  });
});
