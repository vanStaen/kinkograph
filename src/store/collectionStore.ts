import { action, makeObservable, observable } from "mobx";

import { getCollections } from "./calls/getCollections";
import { patchCollection } from "./calls/patchCollection";
import { notifyError } from "../helpers/notifyError";
import i18n from "i18next";

const notifyCollectionError = (err: unknown) =>
  notifyError(err, i18n.t("errors.actions.collection"));

export class CollectionStore {
  loading = true;
  collections = [];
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
    });
  }

  setCollections = (collections) => {
    this.collections = collections;
  };

  setLoading = (loading) => {
    this.loading = loading;
  };

  setError = (error: unknown) => {
    this.error = error;
  };

  setSelectedCollection = (selectedCollection) => {
    this.selectedCollection = selectedCollection;
  };

  fetchCollections = async () => {
    this.setLoading(true);
    try {
      const fetchedCollections = await getCollections();
      this.setCollections(fetchedCollections);
      this.setError(null);
    } catch (err) {
      console.error(err);
      this.setError(err);
    }
    this.setLoading(false);
  };

  addToCollection = (collectionId, pictureId) => {
    const collectionIndex = this.collections.findIndex(
      (collection) => collectionId === collection.id,
    );
    const pictureIndex = this.collections[collectionIndex].pictures.findIndex(
      (id) => pictureId === id,
    );
    if (pictureIndex < 0) {
      this.collections[collectionIndex].pictures.push(pictureId);
    }
    patchCollection(collectionId, {
      pictures: this.collections[collectionIndex].pictures,
    }).catch(notifyCollectionError);
  };

  deleteFromCollection = (collectionId, pictureId) => {
    const collectionIndex = this.collections.findIndex(
      (collection) => collectionId === collection.id,
    );
    const pictureIndex = this.collections[collectionIndex].pictures.findIndex(
      (id) => pictureId === id,
    );
    if (pictureIndex < 0) {
      return;
    }
    this.collections[collectionIndex].pictures.splice(pictureIndex, 1);
    patchCollection(collectionId, {
      pictures: this.collections[collectionIndex].pictures,
    }).catch(notifyCollectionError);
  };
}

export const collectionStore = new CollectionStore();
