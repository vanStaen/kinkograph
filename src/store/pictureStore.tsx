import React from "react";
import { action, makeObservable, observable, runInAction } from "mobx";
import { notification } from "antd";
import { CameraOutlined } from "@ant-design/icons";

import { getFilteredTags } from "./calls/getTags";
import { getPicturesPerPage, getTotalPictures } from "./calls/getPictures";
import { userStore } from "./userStore";
import { NOTIFICATION_PLACEMENT } from "../helpers/notifyError";

export class PictureStore {
  PAGE_SIZE = 10;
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
      tags: observable,
      setTags: action,
      isTagInputActive: observable,
      setIsTagInputActive: action,
    });
  }

  fetchPictures = async () => {
    try {
      const pictures = await getPicturesPerPage(
        this.pageNumber,
        this.PAGE_SIZE,
        this.filter,
      );
      const totalPictures = await getTotalPictures(this.filter);
      if (pictures.length < this.PAGE_SIZE) {
        pictureStore.setLastPageReached(true);
      } else {
        pictureStore.setLastPageReached(false);
      }
      const tags = await getFilteredTags(this.filter);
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
