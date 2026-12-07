import { action, makeObservable, observable } from "mobx";

import { getCollections } from './calls/getCollections';
import { patchCollection } from './calls/patchCollection';
import { postCollection } from './calls/postCollection';

export class CollectionStore {
  loading = true;
  collections = [];
  selectedCollection = null;

  constructor() {
    makeObservable(this, {
      loading: observable,
      setLoading: action,
      collections: observable,
      setCollections: action,
      selectedCollection: observable,
      setSelectedCollection: action,
      fetchCollections: action,
      addToCollection: action,
      deleteFromCollection: action,
      createCollection: action,
      saveToNewCollection: action,
    });
  }

  setCollections = (collections) => {
    this.collections = collections;
  };

  setLoading = (loading) => {
    this.loading = loading;
  };

  setSelectedCollection = (selectedCollection) => {
    this.selectedCollection = selectedCollection;
  };

  fetchCollections = async () => {
    try {
      const fetchedCollections = await getCollections();
      this.setCollections(fetchedCollections);
    } catch (err) {
      console.log(err);
    }
    this.setLoading(false);
  };

  isPictureInCollection = (collectionId, pictureId) => {
    const collection = this.collections.find(
      (collection) => collection.id === collectionId,
    );
    return !!collection && collection.pictures.includes(pictureId);
  };

  addToCollection = async (collectionId, pictureId) => {
    const collection = this.collections.find(
      (collection) => collectionId === collection.id,
    );
    if (!collection || collection.pictures.includes(pictureId)) {
      return;
    }
    collection.pictures.push(pictureId);
    try {
      await patchCollection(collectionId, {
        pictures: collection.pictures,
      });
    } catch (err) {
      // Roll back the optimistic update
      this.removePictureLocally(collectionId, pictureId);
      throw err;
    }
  };

  deleteFromCollection = async (collectionId, pictureId) => {
    const collection = this.collections.find(
      (collection) => collectionId === collection.id,
    );
    if (!collection || !collection.pictures.includes(pictureId)) {
      return;
    }
    this.removePictureLocally(collectionId, pictureId);
    try {
      await patchCollection(collectionId, {
        pictures: collection.pictures,
      });
    } catch (err) {
      // Roll back the optimistic update
      this.addPictureLocally(collectionId, pictureId);
      throw err;
    }
  };

  addPictureLocally = action((collectionId, pictureId) => {
    const collection = this.collections.find((c) => c.id === collectionId);
    if (collection && !collection.pictures.includes(pictureId)) {
      collection.pictures.push(pictureId);
    }
  });

  removePictureLocally = action((collectionId, pictureId) => {
    const collection = this.collections.find((c) => c.id === collectionId);
    if (collection) {
      const index = collection.pictures.indexOf(pictureId);
      index >= 0 && collection.pictures.splice(index, 1);
    }
  });

  createCollection = async (title) => {
    const trimmedTitle = title?.trim();
    if (!trimmedTitle) {
      throw new Error("A moodboard needs a title");
    }
    const newCollection = await postCollection(trimmedTitle);
    this.setCollections([
      { ...newCollection, pictures: newCollection.pictures || [] },
      ...this.collections,
    ]);
    return newCollection;
  };

  saveToNewCollection = async (title, pictureId) => {
    const newCollection = await this.createCollection(title);
    await this.addToCollection(newCollection.id, pictureId);
    return newCollection;
  };
}

export const collectionStore = new CollectionStore();
