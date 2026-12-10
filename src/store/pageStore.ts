import { action, computed, makeObservable, observable } from "mobx";

/** What the drawer over the gallery shows */
export type PersonalSection = "favorites" | "collections";

export class PageStore {
  showMenu = false;
  showFavorite = false;
  showCollections = false;

  constructor() {
    makeObservable(this, {
      showMenu: observable,
      setShowMenu: action,
      showFavorite: observable,
      setShowFavorite: action,
      showCollections: observable,
      setShowCollections: action,
      openPersonal: action,
      personalSection: computed,
    });
  }

  setShowMenu = async (showMenu) => {
    this.showMenu = showMenu;
  };

  setShowFavorite = async (showFavorite) => {
    this.showFavorite = showFavorite;
  };

  setShowCollections = async (showCollections) => {
    this.showCollections = showCollections;
  };

  /** Shows the favorites or the collections (only one), or neither */
  openPersonal = (section: PersonalSection | null) => {
    this.showFavorite = section === "favorites";
    this.showCollections = section === "collections";
  };

  get personalSection(): PersonalSection | null {
    if (this.showCollections) return "collections";
    if (this.showFavorite) return "favorites";
    return null;
  }
}

export const pageStore = new PageStore();
