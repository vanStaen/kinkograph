import { action, makeObservable, observable } from "mobx";

import { getCollections } from "./calls/getCollections.js";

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
}

export const collectionStore = new CollectionStore();
