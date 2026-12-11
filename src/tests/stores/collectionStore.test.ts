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
jest.mock("../../store/calls/collectionSharing", () => ({
  postCollaborator: jest.fn(),
  deleteCollaborator: jest.fn(),
  postCollectionPicture: jest.fn(),
  deleteCollectionPicture: jest.fn(),
  postInvitation: jest.fn(),
  deleteInvitation: jest.fn(),
}));
jest.mock("../../helpers/notifyError", () => ({ notifyError: jest.fn() }));

import { collectionStore } from "../../store/collectionStore";
import { patchCollection } from "../../store/calls/patchCollection";
import { postCollection } from "../../store/calls/postCollection";
import { deleteCollection } from "../../store/calls/deleteCollection";
import { notifyError } from "../../helpers/notifyError";
import {
  deleteCollaborator,
  deleteCollectionPicture,
  postCollaborator,
  postCollectionPicture,
  postInvitation,
  deleteInvitation,
} from "../../store/calls/collectionSharing";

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

  it("adds and removes pictures, one at a time", async () => {
    (postCollectionPicture as jest.Mock).mockResolvedValue({
      // A friend added 20 meanwhile
      pictures: [10, 11, 20, 12],
    });
    await collectionStore.addToCollection(1, 12);
    expect(postCollectionPicture).toHaveBeenLastCalledWith(1, 12);
    expect(collectionStore.getCollection(1)?.pictures).toEqual([
      10, 11, 20, 12,
    ]);
    // Already in it: nothing to save
    await collectionStore.addToCollection(1, 12);
    expect(postCollectionPicture).toHaveBeenCalledTimes(1);

    (deleteCollectionPicture as jest.Mock).mockResolvedValue({
      pictures: [11, 20, 12],
    });
    await collectionStore.deleteFromCollection(1, 10);
    expect(deleteCollectionPicture).toHaveBeenLastCalledWith(1, 10);
    expect(collectionStore.getCollection(1)?.pictures).toEqual([11, 20, 12]);
    expect(patchCollection).not.toHaveBeenCalled();
  });

  it("puts the pictures back when the server refuses", async () => {
    (postCollectionPicture as jest.Mock).mockRejectedValue(new Error("nope"));
    const adding = collectionStore.addToCollection(1, 12);
    expect(collectionStore.getCollection(1)?.pictures).toEqual([10, 11, 12]);
    await adding;
    expect(collectionStore.getCollection(1)?.pictures).toEqual([10, 11]);
    expect(notifyError).toHaveBeenCalled();
  });

  it("shares a collection with a friend, and stops", async () => {
    const friend = {
      id: 5,
      username: "friend",
      firstname: null,
      lastname: null,
      avatarUrl: null,
    };
    (postCollaborator as jest.Mock).mockResolvedValue({
      ...collection(1, [10, 11]),
      collaborators: [friend],
    });
    expect(await collectionStore.shareWith(1, 5)).toBe(true);
    expect(postCollaborator).toHaveBeenCalledWith(1, 5);
    expect(collectionStore.getCollection(1)?.collaborators).toEqual([friend]);

    (deleteCollaborator as jest.Mock).mockResolvedValue({
      ...collection(1, [10, 11]),
      collaborators: [],
    });
    expect(await collectionStore.unshare(1, 5)).toBe(true);
    expect(collectionStore.getCollection(1)?.collaborators).toEqual([]);
  });

  it("leaves a collection a friend shared", async () => {
    (deleteCollaborator as jest.Mock).mockResolvedValue(null);
    expect(await collectionStore.leaveCollection(2)).toBe(true);
    expect(deleteCollaborator).toHaveBeenCalledWith(2, "me");
    expect(collectionStore.collections.map((c) => c.id)).toEqual([1]);
  });

  it("keeps the invitations apart, until accepted or declined", async () => {
    collectionStore.setCollections([
      collection(1),
      { ...collection(2), isOwner: false, isPending: true },
      { ...collection(3), isOwner: false, isPending: true },
    ]);
    expect(collectionStore.joinedCollections.map((c) => c.id)).toEqual([1]);
    expect(collectionStore.invitations.map((c) => c.id)).toEqual([2, 3]);

    (postInvitation as jest.Mock).mockResolvedValue({
      ...collection(2),
      isOwner: false,
    });
    expect(await collectionStore.acceptInvitation(2)).toBe(true);
    expect(collectionStore.joinedCollections.map((c) => c.id)).toEqual([1, 2]);

    (deleteInvitation as jest.Mock).mockResolvedValue(null);
    expect(await collectionStore.declineInvitation(3)).toBe(true);
    expect(collectionStore.collections.map((c) => c.id)).toEqual([1, 2]);
  });
});
