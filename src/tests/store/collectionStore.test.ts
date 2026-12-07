import { CollectionStore } from "../../store/collectionStore";
import { patchCollection } from "../../store/calls/patchCollection";
import { postCollection } from "../../store/calls/postCollection";

jest.mock("../../store/calls/patchCollection", () => ({
  patchCollection: jest.fn(),
}));
jest.mock("../../store/calls/postCollection", () => ({
  postCollection: jest.fn(),
}));
jest.mock("../../store/calls/getCollections", () => ({
  getCollections: jest.fn(),
}));

describe("CollectionStore - save looks to my moodboard", () => {
  let store;

  beforeEach(() => {
    jest.resetAllMocks();
    store = new CollectionStore();
    store.setCollections([{ id: 1, title: "Mine", pictures: [10] }]);
  });

  test("saves a picture into an existing moodboard", async () => {
    patchCollection.mockResolvedValue({});
    await store.addToCollection(1, 42);
    expect(store.collections[0].pictures).toEqual([10, 42]);
    expect(patchCollection).toHaveBeenCalledWith(1, { pictures: [10, 42] });
  });

  test("does not save the same picture twice", async () => {
    await store.addToCollection(1, 10);
    expect(store.collections[0].pictures).toEqual([10]);
    expect(patchCollection).not.toHaveBeenCalled();
  });

  test("rolls back when saving fails", async () => {
    patchCollection.mockRejectedValue(new Error("500"));
    await expect(store.addToCollection(1, 42)).rejects.toThrow();
    expect(store.collections[0].pictures).toEqual([10]);
  });

  test("removes a picture, and rolls back when that fails", async () => {
    patchCollection.mockRejectedValueOnce(new Error("500"));
    await expect(store.deleteFromCollection(1, 10)).rejects.toThrow();
    expect(store.collections[0].pictures).toEqual([10]);

    patchCollection.mockResolvedValue({});
    await store.deleteFromCollection(1, 10);
    expect(store.collections[0].pictures).toEqual([]);
  });

  test("creates a new moodboard and saves the picture in it", async () => {
    postCollection.mockResolvedValue({ id: 2, title: "Inspo", pictures: [] });
    patchCollection.mockResolvedValue({});
    await store.saveToNewCollection("  Inspo ", 42);
    expect(postCollection).toHaveBeenCalledWith("Inspo");
    expect(store.collections[0]).toMatchObject({ id: 2, pictures: [42] });
    expect(store.collections).toHaveLength(2);
  });

  test("refuses to create a moodboard without a title", async () => {
    await expect(store.createCollection("   ")).rejects.toThrow();
    expect(postCollection).not.toHaveBeenCalled();
  });
});
