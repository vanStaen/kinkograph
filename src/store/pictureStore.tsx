import React from "react";
import { action, makeObservable, observable, runInAction } from "mobx";
import { notification } from "antd";
import { CameraOutlined } from "@ant-design/icons";

import { getFilteredTags } from "./calls/getTags";
import { getPicturesPerPage, getTotalPictures } from "./calls/getPictures";
import { userStore } from "./userStore";
import { settingsStore } from "./settingsStore";
import { NOTIFICATION_PLACEMENT } from "../helpers/toast";

// The last search of the gallery, when the user wants it remembered (see the
// setting "rememberFilter"): { filter, page }
export const LAST_VIEW_KEY = "kg.gallery.lastView";

// The shuffle of the random order: the same for the whole visit, so that the
// pages follow each other without repeating a picture
const newRandomSeed = () => Math.floor(Math.random() * 2 ** 31);

const readLastView = (): { filter: string[]; page: number } | null => {
  try {
    const stored = JSON.parse(localStorage.getItem(LAST_VIEW_KEY) ?? "null");
    if (!stored || !Array.isArray(stored.filter)) return null;
    return {
      filter: stored.filter.filter((tag) => typeof tag === "string"),
      page: Number.isInteger(stored.page) && stored.page > 0 ? stored.page : 1,
    };
  } catch {
    return null;
  }
};

export class PictureStore {
  randomSeed = newRandomSeed();
  pageNumber = 1;
  totalPictures = 0;
  selected = null;
  lastPageReached = false;
  showOverlay = false;
  isGalleryLoading = true;
  // What went wrong when loading the pictures (null when they loaded)
  loadError: unknown = null;
  isGalleryLazyLoading = false;
  isGalleryLazyMode = false;
  galleryNeedsRefresh = true;
  isTagInputActive = false;
  allPictures = [];
  tags = [];
  filter: string[] = [];

  constructor() {
    makeObservable(this, {
      pageNumber: observable,
      setPageNumber: action,
      lastPageReached: observable,
      setLastPageReached: action,
      showOverlay: observable,
      setShowOverlay: action,
      selected: observable,
      setSelected: action,
      changeSelected: action,
      allPictures: observable,
      setAllPictures: action,
      totalPictures: observable,
      setTotalPictures: action,
      filter: observable,
      addFilter: action,
      setFilter: action,
      isGalleryLoading: observable,
      loadError: observable,
      setLoadError: action,
      setIsGalleryLoading: action,
      isGalleryLazyLoading: observable,
      isGalleryLazyMode: observable,
      galleryNeedsRefresh: observable,
      setGalleryNeedsRefresh: action,
      fetchPictures: action,
      fetchNewAndAddPictures: action,
      nextPageHandler: action,
      goToPageHandler: action,
      randomSeed: observable,
      reload: action,
      restoreLastView: action,
      tags: observable,
      setTags: action,
      isTagInputActive: observable,
      setIsTagInputActive: action,
    });
  }

  /** The pictures per page, as chosen in the settings */
  get PAGE_SIZE(): number {
    return Number(settingsStore.value<string>("pageSize")) || 24;
  }

  /** Whether the gallery goes from page to page (not an endless scroll) */
  get isPagedMode(): boolean {
    return settingsStore.value<string>("galleryMode") === "pages";
  }

  /** The order and the tag matching chosen in the settings */
  get galleryQuery() {
    return {
      sort: settingsStore.value<string>("sort"),
      seed: this.randomSeed,
      tagMatch: settingsStore.value<string>("tagMatch"),
    };
  }

  /** Keeps the search and the page, if the user wants them remembered */
  rememberView = () => {
    try {
      if (settingsStore.value<boolean>("rememberFilter")) {
        localStorage.setItem(
          LAST_VIEW_KEY,
          JSON.stringify({ filter: this.filter, page: this.pageNumber }),
        );
      } else {
        localStorage.removeItem(LAST_VIEW_KEY);
      }
    } catch {
      // Private mode or storage disabled: nothing is remembered
    }
  };

  /**
   * Starts from the last search (and its page, when going from page to
   * page), if the user wants it remembered. Says whether there was one.
   */
  restoreLastView = (): boolean => {
    if (!settingsStore.value<boolean>("rememberFilter")) return false;
    const lastView = readLastView();
    if (!lastView) return false;
    this.filter = lastView.filter;
    this.pageNumber = this.isPagedMode ? lastView.page : 1;
    return true;
  };

  /** Loads the gallery again from its first page (after a setting changed) */
  reload = () => {
    this.randomSeed = newRandomSeed();
    this.setPageNumber(1);
    this.setIsGalleryLoading(true);
    return this.fetchPictures();
  };

  fetchPictures = async () => {
    try {
      const { tagMatch } = this.galleryQuery;
      const pictures = await getPicturesPerPage(
        this.pageNumber,
        this.PAGE_SIZE,
        this.filter,
        this.galleryQuery,
      );
      const totalPictures = await getTotalPictures(this.filter, tagMatch);
      if (pictures.length < this.PAGE_SIZE) {
        pictureStore.setLastPageReached(true);
      } else {
        pictureStore.setLastPageReached(false);
      }
      const tags = await getFilteredTags(this.filter, tagMatch);
      pictureStore.setTags(tags);
      this.setAllPictures(pictures);
      this.setTotalPictures(totalPictures);
      this.setLoadError(null);

      if (
        totalPictures > userStore.numberOfPicAtLastLogin &&
        userStore.numberOfPicAtLastLogin !== null
      ) {
        const numberOfNewPictures =
          totalPictures - userStore.numberOfPicAtLastLogin;
        notification.open({
          message: `There is ${numberOfNewPictures} new picture${
            numberOfNewPictures > 1 ? "s" : ""
          } since your last visit.`,
          placement: NOTIFICATION_PLACEMENT,
          className: "app__blackNotification",
          duration: 5,
          icon: <CameraOutlined style={{ color: "var(--kg-text-subtle)" }} />,
        });
      }
    } catch (err) {
      console.error(err);
      this.setLoadError(err);
    }
    pictureStore.setIsGalleryLoading(false);
  };

  /**
   * Fetches the given page and appends it to the gallery. The page number is
   * advanced in the same step, so that a loader triggered by the re-render
   * (scroll or resize handler) asks for the page after it, not this one again.
   */
  fetchNewAndAddPictures = async (nextPage) => {
    const filter = this.filter;
    try {
      const nextPictures = await getPicturesPerPage(
        nextPage,
        this.PAGE_SIZE,
        this.filter,
        this.galleryQuery,
      );
      // The gallery was reloaded meanwhile (other filter or page): drop it
      if (this.filter !== filter || this.pageNumber !== nextPage - 1) {
        return false;
      }
      runInAction(() => {
        const shownIds = new Set(this.allPictures.map((p) => p.id));
        const newPictures = nextPictures.filter((p) => !shownIds.has(p.id));
        this.setLastPageReached(nextPictures.length < this.PAGE_SIZE);
        this.setPageNumber(nextPage);
        this.setAllPictures(this.allPictures.concat(newPictures));
        // Released with the rest: the re-render may load the page after this
        this.isGalleryLazyLoading = false;
      });
      return true;
    } catch (err) {
      // The page is tried again on the next scroll
      console.error(err);
      return false;
    } finally {
      this.isGalleryLazyLoading = false;
    }
  };

  nextPageHandler = async (next) => {
    pictureStore.setIsGalleryLoading(true);
    if (next) {
      const nextPage = this.pageNumber + 1;
      this.pageNumber = nextPage;
      await this.fetchPictures();
    } else {
      const previousPage = this.pageNumber - 1;
      this.pageNumber = previousPage;
      await this.fetchPictures();
    }
  };

  nextPageLazyLoader = async () => {
    // Page by page: the pagination of the footer loads the next one
    if (this.isPagedMode) return;
    if (!this.isGalleryLazyMode) {
      this.isGalleryLazyMode = true;
    }
    if (!this.isGalleryLazyLoading && !this.lastPageReached) {
      const nextPage = this.pageNumber + 1;
      this.isGalleryLazyLoading = true;
      await this.fetchNewAndAddPictures(nextPage);
    }
  };

  goToPageHandler = async (page) => {
    pictureStore.setIsGalleryLoading(true);
    this.pageNumber = parseInt(page);
    this.rememberView();
    await this.fetchPictures();
  };

  setPageNumber = (pageNumber) => {
    this.pageNumber = pageNumber;
  };

  setLastPageReached = (lastPageReached) => {
    this.lastPageReached = lastPageReached;
  };

  setShowOverlay = (showOverlay) => {
    this.showOverlay = showOverlay;
  };

  changeSelected = async (next) => {
    const selected = this.selected;
    const maxSelectable = this.allPictures.length - 1;
    if (next) {
      if (selected === maxSelectable) {
        await this.nextPageHandler(true);
        this.selected = 0;
      } else {
        this.selected = selected + 1;
      }
    } else {
      if (selected === 0) {
        await this.nextPageHandler(false);
        this.selected = this.PAGE_SIZE - 1;
      } else {
        this.selected = selected - 1;
      }
    }
  };

  setSelected = async (selected) => {
    this.selected = selected;
  };

  setAllPictures = (allPictures) => {
    this.allPictures = allPictures;
  };

  setTotalPictures = (totalPictures) => {
    this.totalPictures = totalPictures;
  };

  addFilter = (newFilter) => {
    // setFilter resets the page and fetches the pictures.
    this.setFilter([...this.filter, newFilter]);
  };

  setFilter = (filter) => {
    this.filter = filter;
    pictureStore.setIsGalleryLoading(true);
    this.setPageNumber(1);
    this.rememberView();
    pictureStore.fetchPictures();
  };

  setLoadError = (loadError: unknown) => {
    this.loadError = loadError;
  };

  /** Loads the current page again, after an error */
  retryFetchPictures = () => {
    this.setIsGalleryLoading(true);
    return this.fetchPictures();
  };

  setIsGalleryLoading = (isGalleryLoading) => {
    this.isGalleryLoading = isGalleryLoading;
  };

  setGalleryNeedsRefresh = (galleryNeedsRefresh) => {
    this.galleryNeedsRefresh = galleryNeedsRefresh;
  };

  setIsTagInputActive = (isTagInputActive) => {
    this.isTagInputActive = isTagInputActive;
  };

  setTags = (tags) => {
    this.tags = tags;
  };
}

export const pictureStore = new PictureStore();
