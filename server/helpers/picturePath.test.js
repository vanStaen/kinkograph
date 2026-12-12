import { keysOfPath, picturePath, suffixOfPath } from "./picturePath.js";

describe("picturePath", () => {
  it("is in the folder of the uploader", () => {
    expect(picturePath({ key: "abc", userId: 7 })).toBe("7/abc");
    expect(picturePath({ key: "abc", userId: 7 }, "_t")).toBe("7/abc_t");
  });

  it("is in the folder of the user 1 for the older pictures", () => {
    expect(picturePath({ key: "abc", userId: null }, "_t")).toBe("1/abc_t");
    expect(picturePath({ key: "abc" })).toBe("1/abc");
  });
});

describe("keysOfPath", () => {
  it("is the name after the folder, also without its suffix", () => {
    expect(keysOfPath("7/abc_t")).toEqual(["abc_t", "abc"]);
    expect(keysOfPath("7/abc_b")).toEqual(["abc_b", "abc"]);
    expect(keysOfPath("7/abc")).toEqual(["abc"]);
  });

  it("is undefined for a path not in a folder", () => {
    expect(keysOfPath("abc_t")).toBeUndefined();
  });
});

describe("suffixOfPath", () => {
  it("is what follows the key of the picture", () => {
    expect(suffixOfPath("7/abc_b", { key: "abc" })).toBe("_b");
    expect(suffixOfPath("7/abc", { key: "abc" })).toBe("");
  });
});
