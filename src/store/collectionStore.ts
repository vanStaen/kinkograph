import { action, computed, makeObservable, observable } from "mobx";

import { getCollections } from "./calls/getCollections";
import { patchCollection } from "./calls/patchCollection";
import { postCollection } from "./calls/postCollection";
import { deleteCollection } from "./calls/deleteCollection";
import {
  deleteCollaborator,
  deleteCollectionPicture,
  deleteInvitation,
  postCollaborator,
  postCollectionPicture,
  postInvitation,
} from "./calls/collectionSharing";
import type { UserSummary } from "../pages/Profile/profileApi";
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
  /** False for a collection someone else shares with the user */
  isOwner?: boolean;
  /** The user is invited to it, and has not accepted yet */
  isPending?: boolean;
  /** Who owns it, and the people it is shared with */
  owner?: UserSummary | null;
  collaborators?: UserSummary[];
  /** Who is invited and has not accepted yet (for its owner only) */
  pending?: UserSummary[];
  archived?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** Whether the user owns this collection (not shared with them by someone else) */
export const ownsCollection = (collection: CollectionData) =>
  collection.isOwner !== false;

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
      joinedCollections: computed,
      invitations: computed,
      setCollections: action,
      selectedCollection: observable,
      setSelectedCollection: action,
      fetchCollections: action,
      addToCollection: action,
      deleteFromCollection: action,
      replaceCollection: action,
      removeCollection: action,
      setPictures: action,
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

  /** The collections of the user and the ones they joined */
  get joinedCollections() {
    return this.collections.filter((collection) => !collection.isPending);
  }

  /** The collections the user is invited to, not accepted yet */
  get invitations() {
    return this.collections.filter((collection) => collection.isPending);
  }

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

  setPictures = (collectionId: number, pictures: number[]) => {
    const collection = this.getCollection(collectionId);
    if (collection) collection.pictures = pictures;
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
      this.replaceCollection({
        ...created,
        pictures: created.pictures ?? [],
        isOwner: true,
        collaborators: [],
      });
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

  /**
   * Adds a picture to a collection, or removes it, at once; then takes its
   * pictures as the server has them (someone else may have changed them too),
   * or puts them back as they were when the server refuses.
   */
  private changePicture = async (
    collectionId: number,
    pictureId: number,
    adding: boolean,
  ) => {
    const collection = this.getCollection(collectionId);
    if (!collection || collection.pictures.includes(pictureId) === adding) {
      return;
    }
    const previous = [...collection.pictures];
    this.setPictures(
      collectionId,
      adding
        ? [...previous, pictureId]
        : previous.filter((id) => id !== pictureId),
    );
    try {
      const saved = await (
        adding ? postCollectionPicture : deleteCollectionPicture
      )(collectionId, pictureId);
      if (Array.isArray(saved?.pictures)) {
        this.setPictures(collectionId, saved.pictures);
      }
    } catch (err) {
      this.setPictures(collectionId, previous);
      notifyCollectionError(err);
    }
  };

  addToCollection = (collectionId: number, pictureId: number) =>
    this.changePicture(collectionId, pictureId, true);

  deleteFromCollection = (collectionId: number, pictureId: number) =>
    this.changePicture(collectionId, pictureId, false);

  /** Invites someone to a collection; resolves with whether it was sent */
  shareWith = async (collectionId: number, userId: number) => {
    try {
      const updated: CollectionData = await postCollaborator(
        collectionId,
        userId,
      );
      this.replaceCollection(updated);
      return true;
    } catch (err) {
      notifyCollectionError(err);
      return false;
    }
  };

  /** Stops sharing a collection with someone */
  unshare = async (collectionId: number, userId: number) => {
    try {
      const updated: CollectionData = await deleteCollaborator(
        collectionId,
        userId,
      );
      if (updated) this.replaceCollection(updated);
      return true;
    } catch (err) {
      notifyCollectionError(err);
      return false;
    }
  };

  /** Accepts the invitation to a collection: it joins the others */
  acceptInvitation = async (collectionId: number) => {
    try {
      const joined: CollectionData = await postInvitation(collectionId);
      this.replaceCollection({ ...joined, isPending: false });
      return true;
    } catch (err) {
      notifyCollectionError(err);
      return false;
    }
  };

  /** Declines the invitation to a collection: it leaves the list */
  declineInvitation = async (collectionId: number) => {
    try {
      await deleteInvitation(collectionId);
      this.removeCollection(collectionId);
      return true;
    } catch (err) {
      notifyCollectionError(err);
      return false;
    }
  };

  /** Leaves a collection someone shared: it is no longer in the list */
  leaveCollection = async (collectionId: number) => {
    try {
      await deleteCollaborator(collectionId, "me");
      this.removeCollection(collectionId);
      return true;
    } catch (err) {
      notifyCollectionError(err);
      return false;
    }
  };
}

export const collectionStore = new CollectionStore();
