jest.mock("../../store/calls/getPictures", () => ({
  getPicturesPerPage: jest.fn(),
  getTotalPictures: jest.fn(),
}));
jest.mock("../../store/calls/getTags", () => ({
  getFilteredTags: jest.fn(),
}));
jest.mock("../../store/userStore", () => ({
  userStore: { numberOfPicAtLastLogin: null },
}));

import { reaction } from "mobx";

import { pictureStore } from "../../store/pictureStore";
import { getPicturesPerPage } from "../../store/calls/getPictures";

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
    expect(getPicturesPerPage).toHaveBeenNthCalledWith(1, 2, 10, []);
    expect(getPicturesPerPage).toHaveBeenNthCalledWith(2, 3, 10, []);
    expect(pictureStore.pageNumber).toBe(3);
    expect(ids).toHaveLength(30);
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

    expect(pictureStore.allPictures).toHaveLength(10);
    expect(pictureStore.pageNumber).toBe(1);
    pictureStore.filter = [];
  });
});
