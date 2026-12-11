jest.mock("../../store/calls/getPictures", () => ({
  getPicturesPerPage: jest.fn(),
  getTotalPictures: jest.fn(),
}));
jest.mock("../../store/calls/getTags", () => ({
  getFilteredTags: jest.fn(),
}));
jest.mock("../../store/userStore", () => ({
  userStore: {
    numberOfPicAtLastLogin: null,
    profilSettings: {},
    emailSettings: {},
  },
}));
jest.mock("../../store/authStore", () => ({
  authStore: { hasAccess: false, isGuest: false },
}));

import { reaction } from "mobx";

import { LAST_VIEW_KEY, pictureStore } from "../../store/pictureStore";
import { settingsStore } from "../../store/settingsStore";
import {
  getPicturesPerPage,
  getTotalPictures,
} from "../../store/calls/getPictures";
import { getFilteredTags } from "../../store/calls/getTags";

const page = (n: number) =>
  Array.from({ length: pictureStore.PAGE_SIZE }, (_, i) => ({
    id: (n - 1) * pictureStore.PAGE_SIZE + i + 1,
  }));

describe("pictureStore lazy loading", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getPicturesPerPage as jest.Mock).mockImplementation(async (n) => page(n));
    pictureStore.setPageNumber(1);
    pictureStore.setLastPageReached(false);
    pictureStore.setAllPictures(page(1));
    pictureStore.isGalleryLazyLoading = false;
  });

  it("doesn't load the same page twice when the gallery asks again on re-render", async () => {
    // Like the gallery: rendering the new pictures asks for more right away
    let reentrantLoad: Promise<void> | undefined;
    const dispose = reaction(
      () => pictureStore.allPictures.length,
      () => {
        if (!reentrantLoad) reentrantLoad = pictureStore.nextPageLazyLoader();
      },
    );
    await pictureStore.nextPageLazyLoader();
    await reentrantLoad;
    dispose();

    const ids = pictureStore.allPictures.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const query = {
      sort: "newest",
      seed: pictureStore.randomSeed,
      tagMatch: "all",
    };
    expect(getPicturesPerPage).toHaveBeenNthCalledWith(1, 2, 24, [], query);
    expect(getPicturesPerPage).toHaveBeenNthCalledWith(2, 3, 24, [], query);
    expect(pictureStore.pageNumber).toBe(3);
    expect(ids).toHaveLength(72);
  });

  it("drops a page that arrives after the gallery was reloaded", async () => {
    let resolve: (pictures: unknown[]) => void = () => {};
    (getPicturesPerPage as jest.Mock).mockReturnValueOnce(
      new Promise((r) => (resolve = r)),
    );
    const loading = pictureStore.nextPageLazyLoader();
    // The gallery goes back to the first page meanwhile
    pictureStore.setPageNumber(1);
    pictureStore.setAllPictures(page(1));
    pictureStore.filter = ["Rope"];
    resolve(page(2));
    await loading;

    expect(pictureStore.allPictures).toHaveLength(24);
    expect(pictureStore.pageNumber).toBe(1);
    pictureStore.filter = [];
  });
});

describe("pictureStore and the gallery settings", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    settingsStore.loadBrowserValues();
    (getPicturesPerPage as jest.Mock).mockImplementation(async (n) => page(n));
    (getTotalPictures as jest.Mock).mockResolvedValue(100);
    (getFilteredTags as jest.Mock).mockResolvedValue([]);
    pictureStore.filter = [];
    pictureStore.setPageNumber(1);
    pictureStore.setLastPageReached(false);
    pictureStore.isGalleryLazyLoading = false;
  });

  afterEach(() => {
    localStorage.clear();
    settingsStore.loadBrowserValues();
  });

  it("asks for the pictures per page, the order and the tag matching chosen", async () => {
    await settingsStore.set("pageSize", "48");
    await settingsStore.set("sort", "random");
    await settingsStore.set("tagMatch", "any");
    pictureStore.filter = ["Rope", "Wax"];
    await pictureStore.fetchPictures();
    expect(getPicturesPerPage).toHaveBeenCalledWith(1, 48, ["Rope", "Wax"], {
      sort: "random",
      seed: pictureStore.randomSeed,
      tagMatch: "any",
    });
    expect(getTotalPictures).toHaveBeenCalledWith(["Rope", "Wax"], "any");
    expect(getFilteredTags).toHaveBeenCalledWith(["Rope", "Wax"], "any");
  });

  it("loads nothing on scroll when the gallery goes page by page", async () => {
    await settingsStore.set("galleryMode", "pages");
    await pictureStore.nextPageLazyLoader();
    expect(getPicturesPerPage).not.toHaveBeenCalled();
  });

  it("shuffles again and starts from the first page on reload", async () => {
    const seed = pictureStore.randomSeed;
    pictureStore.setPageNumber(3);
    jest.spyOn(Math, "random").mockReturnValueOnce(0.123);
    await pictureStore.reload();
    expect(pictureStore.pageNumber).toBe(1);
    expect(pictureStore.randomSeed).not.toBe(seed);
  });

  it("remembers the last search only when asked to", async () => {
    pictureStore.setFilter(["Rope"]);
    expect(localStorage.getItem(LAST_VIEW_KEY)).toBeNull();
    expect(pictureStore.restoreLastView()).toBe(false);

    await settingsStore.set("rememberFilter", true);
    await settingsStore.set("galleryMode", "pages");
    pictureStore.setFilter(["Wax"]);
    await pictureStore.goToPageHandler(3);
    pictureStore.filter = [];
    pictureStore.setPageNumber(1);

    expect(pictureStore.restoreLastView()).toBe(true);
    expect(pictureStore.filter).toEqual(["Wax"]);
    expect(pictureStore.pageNumber).toBe(3);

    await settingsStore.set("rememberFilter", false);
    pictureStore.rememberView();
    expect(localStorage.getItem(LAST_VIEW_KEY)).toBeNull();
  });
});
