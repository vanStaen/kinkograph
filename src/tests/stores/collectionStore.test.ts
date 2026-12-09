jest.mock("../../store/calls/getCollections", () => ({
  getCollections: jest.fn(),
}));
jest.mock("../../store/calls/patchCollection", () => ({
  patchCollection: jest.fn(),
}));
jest.mock("../../store/calls/postCollection", () => ({
  postCollection: jest.fn(),
}));
jest.mock("../../store/calls/deleteCollection", () => ({
  deleteCollection: jest.fn(),
}));
jest.mock("../../helpers/notifyError", () => ({ notifyError: jest.fn() }));

import { collectionStore } from "../../store/collectionStore";
import { patchCollection } from "../../store/calls/patchCollection";
import { postCollection } from "../../store/calls/postCollection";
import { deleteCollection } from "../../store/calls/deleteCollection";
import { notifyError } from "../../helpers/notifyError";

const collection = (id: number, pictures: number[] = []) => ({
  id,
  uuid: `uuid-${id}`,
  title: `Collection ${id}`,
  pictures,
  private: false,
});

describe("collectionStore", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    collectionStore.setCollections([collection(1, [10, 11]), collection(2)]);
  });

  it("puts a new collection first", async () => {
    (postCollection as jest.Mock).mockResolvedValue(collection(3));
    const created = await collectionStore.createCollection("Rope");
    expect(postCollection).toHaveBeenCalledWith("Rope");
    expect(created?.id).toBe(3);
    expect(collectionStore.collections.map((c) => c.id)).toEqual([3, 1, 2]);
  });

  it("says when a collection could not be created", async () => {
    (postCollection as jest.Mock).mockRejectedValue(new Error("nope"));
    expect(await collectionStore.createCollection("Rope")).toBeNull();
    expect(notifyError).toHaveBeenCalled();
    expect(collectionStore.collections).toHaveLength(2);
  });

  it("deletes a collection", async () => {
    (deleteCollection as jest.Mock).mockResolvedValue(true);
    expect(await collectionStore.deleteCollection(1)).toBe(true);
    expect(collectionStore.collections.map((c) => c.id)).toEqual([2]);
  });

  it("keeps a collection the server could not delete", async () => {
    (deleteCollection as jest.Mock).mockRejectedValue(new Error("nope"));
    expect(await collectionStore.deleteCollection(1)).toBe(false);
    expect(collectionStore.collections).toHaveLength(2);
  });

  it("renames at once, and puts the name back when the server refuses", async () => {
    let reject: (err: Error) => void = () => undefined;
    (patchCollection as jest.Mock).mockReturnValue(
      new Promise((_, r) => {
        reject = r;
      }),
    );
    const saving = collectionStore.updateCollection(1, { title: "Latex" });
    expect(collectionStore.getCollection(1)?.title).toBe("Latex");
    reject(new Error("nope"));
    expect(await saving).toBe(false);
    expect(collectionStore.getCollection(1)?.title).toBe("Collection 1");
  });

  it("adds and removes pictures", async () => {
    (patchCollection as jest.Mock).mockResolvedValue({});
    collectionStore.addToCollection(1, 12);
    expect(collectionStore.getCollection(1)?.pictures).toEqual([10, 11, 12]);
    expect(patchCollection).toHaveBeenLastCalledWith(1, {
      pictures: [10, 11, 12],
    });
    // Already in it: nothing to save
    collectionStore.addToCollection(1, 12);
    expect(patchCollection).toHaveBeenCalledTimes(1);

    collectionStore.deleteFromCollection(1, 10);
    expect(collectionStore.getCollection(1)?.pictures).toEqual([11, 12]);
  });
});
