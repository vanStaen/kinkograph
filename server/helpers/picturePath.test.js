import { picturePath } from "./picturePath.js";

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
