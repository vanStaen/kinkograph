import { action, makeObservable, observable } from "mobx";

import { getPicturesFromId } from "./calls/getPicturesFromId";
import { patchUser } from "./calls/patchUser";
import { notifyError } from "../helpers/notifyError";
import i18n from "i18next";

const notifyFavoritesError = (err: unknown) =>
  notifyError(err, i18n.t("errors.actions.favorites"));

export class FavoriteStore {
  favoritesId = [];
  favoriteObjectLoading = true;
  favoriteObject = [];
  // What went wrong when loading the favorites (null when they loaded)
  favoriteObjectError: unknown = null;

  constructor() {
    makeObservable(this, {
      favoriteObject: observable,
      setFavoriteObject: action,
      favoriteObjectLoading: observable,
      setFavoriteObjectLoading: action,
      favoriteObjectError: observable,
      setFavoriteObjectError: action,
      fetchFavoriteObject: action,
      favoritesId: observable,
      addToFavoritesId: action,
      setFavoritesId: action,
      deleteFromFavoritesId: action,
    });
  }

  fetchFavoriteObject = async () => {
    try {
      if (this.favoritesId.length > 0) {
        const fetchedFavoriteObject = await getPicturesFromId(this.favoritesId);
        this.setFavoriteObject(fetchedFavoriteObject);
      }
      this.setFavoriteObjectError(null);
    } catch (err) {
      console.error(err);
      this.setFavoriteObjectError(err);
    }
    this.setFavoriteObjectLoading(false);
  };

  setFavoriteObject = (favoriteObject) => {
    this.favoriteObject = favoriteObject;
  };

  setFavoriteObjectError = (favoriteObjectError: unknown) => {
    this.favoriteObjectError = favoriteObjectError;
  };

  setFavoriteObjectLoading = (favoriteObjectLoading) => {
    this.favoriteObjectLoading = favoriteObjectLoading;
  };

  addToFavoritesId = (id) => {
    const index = this.favoritesId.findIndex((pictureId) => pictureId === id);
    if (index < 0) {
      this.favoritesId.push(id);
    }
    patchUser({ favorites: this.favoritesId }).catch(notifyFavoritesError);
  };

  deleteFromFavoritesId = (id) => {
    const index = this.favoritesId.findIndex((pictureId) => pictureId === id);
    if (index < 0) {
      return;
    }
    this.favoritesId.splice(index, 1);
    patchUser({ favorites: this.favoritesId }).catch(notifyFavoritesError);
  };

  setFavoritesId = (favoritesId) => {
    this.favoritesId = favoritesId;
  };
}

export const favoriteStore = new FavoriteStore();
