import { action, makeObservable, observable } from "mobx";

import { getCollections } from "./calls/getCollections";
import { patchCollection } from "./calls/patchCollection";
import { postCollection } from "./calls/postCollection";
import { deleteCollection } from "./calls/deleteCollection";
import { notifyError } from "../helpers/notifyError";
import i18n from "i18next";

const notifyCollectionError = (err: unknown) =>
  notifyError(err, i18n.t("errors.actions.collection"));

export interface CollectionData {
  id: number;
  uuid: string | null;
  title: string;
  desc?: string | null;
  pictures: number[];
  sharedWith?: number[];
  private: boolean;
  archived?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** What the owner can change on a collection */
export type CollectionUpdate = Partial<
  Pick<CollectionData, "title" | "desc" | "pictures" | "private">
>;

export class CollectionStore {
  loading = true;
  collections: CollectionData[] = [];
  selectedCollection = null;
  // What went wrong when loading the collections (null when they loaded)
  error: unknown = null;

  constructor() {
    makeObservable(this, {
      loading: observable,
      setLoading: action,
      error: observable,
      setError: action,
      collections: observable,
      setCollections: action,
      selectedCollection: observable,
      setSelectedCollection: action,
      fetchCollections: action,
      addToCollection: action,
      deleteFromCollection: action,
      replaceCollection: action,
      removeCollection: action,
    });
  }

  setCollections = (collections: CollectionData[]) => {
    this.collections = collections;
  };

  setLoading = (loading: boolean) => {
    this.loading = loading;
  };

  setError = (error: unknown) => {
    this.error = error;
  };

  setSelectedCollection = (selectedCollection) => {
    this.selectedCollection = selectedCollection;
  };

  getCollection = (collectionId: number) =>
    this.collections.find((collection) => collection.id === collectionId);

  fetchCollections = async () => {
    this.setLoading(true);
    try {
      const fetchedCollections = await getCollections();
      this.setCollections(fetchedCollections ?? []);
      this.setError(null);
    } catch (err) {
      console.error(err);
      this.setError(err);
    }
    this.setLoading(false);
  };

  /** Puts a collection in the list, in place of the one with its id */
  replaceCollection = (collection: CollectionData) => {
    const index = this.collections.findIndex(
      (existing) => existing.id === collection.id,
    );
    if (index >= 0) {
      this.collections[index] = collection;
    } else {
      // The newest first, as the server lists them
      this.collections.unshift(collection);
    }
  };

  removeCollection = (collectionId: number) => {
    this.collections = this.collections.filter(
      (collection) => collection.id !== collectionId,
    );
  };

  /** Creates a collection; resolves with it, or null when it failed */
  createCollection = async (title: string): Promise<CollectionData | null> => {
    try {
      const created: CollectionData = await postCollection(title);
      this.replaceCollection({ ...created, pictures: created.pictures ?? [] });
      return created;
    } catch (err) {
      notifyCollectionError(err);
      return null;
    }
  };

  /**
   * Changes a collection at once, and puts it back as it was when the
   * server refuses. Resolves with whether it was saved.
   */
  updateCollection = async (
    collectionId: number,
    data: CollectionUpdate,
  ): Promise<boolean> => {
    const before = this.getCollection(collectionId);
    if (!before) {
      return false;
    }
    const previous = { ...before, pictures: [...before.pictures] };
    this.replaceCollection({ ...previous, ...data });
    try {
      await patchCollection(collectionId, data);
      return true;
    } catch (err) {
      this.replaceCollection(previous);
      notifyCollectionError(err);
      return false;
    }
  };

  /** Deletes a collection; resolves with whether it was deleted */
  deleteCollection = async (collectionId: number): Promise<boolean> => {
    try {
      await deleteCollection(collectionId);
      this.removeCollection(collectionId);
      return true;
    } catch (err) {
      notifyCollectionError(err);
      return false;
    }
  };

  addToCollection = (collectionId: number, pictureId: number) => {
    const collection = this.getCollection(collectionId);
    if (!collection || collection.pictures.includes(pictureId)) {
      return;
    }
    this.updateCollection(collectionId, {
      pictures: [...collection.pictures, pictureId],
    });
  };

  deleteFromCollection = (collectionId: number, pictureId: number) => {
    const collection = this.getCollection(collectionId);
    if (!collection || !collection.pictures.includes(pictureId)) {
      return;
    }
    this.updateCollection(collectionId, {
      pictures: collection.pictures.filter((id) => id !== pictureId),
    });
  };
}

export const collectionStore = new CollectionStore();
