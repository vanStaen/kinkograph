import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options?.count === undefined ? key : `${key}:${options.count}`,
  }),
}));
jest.mock("../../store/calls/getPicturesFromId", () => ({
  getPicturesFromId: jest.fn(),
}));
jest.mock("../../store/calls/patchUser", () => ({
  patchUser: jest.fn().mockResolvedValue({}),
}));
jest.mock("../../helpers/picture/getPictureUrl", () => ({
  getPictureUrl: jest.fn().mockResolvedValue("https://s3/thumb.jpg"),
}));

jest.mock("../../component/GalleryOverlay/GalleryOverlaySimple", () => ({
  GalleryOverlaySimple: ({
    picKey,
    setShowSingleGallery,
    onPrevious,
    onNext,
  }) => (
    <div>
      overlay {picKey}
      <button onClick={() => setShowSingleGallery(false)}>close overlay</button>
      {onPrevious && <button onClick={onPrevious}>previous picture</button>}
      {onNext && <button onClick={onNext}>next picture</button>}
    </div>
  ),
}));

import { FavoritesPanel } from "../../component/Favorites/FavoritesPanel";
import { favoriteStore } from "../../store/favoriteStore";
import { getPicturesFromId } from "../../store/calls/getPicturesFromId";
import { patchUser } from "../../store/calls/patchUser";

const renderPanel = () =>
  render(
    <MemoryRouter initialEntries={["/favorites"]}>
      <Routes>
        <Route path="/favorites" element={<FavoritesPanel />} />
        <Route path="/my-collections" element={<div>collections page</div>} />
        <Route path="/" element={<div>gallery page</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe("FavoritesPanel", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    favoriteStore.setFavoriteObject([]);
    favoriteStore.setFavoriteObjectError(null);
    favoriteStore.setFavoriteObjectLoading(true);
    (getPicturesFromId as jest.Mock).mockImplementation(async (ids) =>
      ids.map((id: number) => ({ id, key: `key${id}` })),
    );
  });

  it("shows the favorites, the latest first", async () => {
    favoriteStore.setFavoritesId([1, 2, 3]);
    renderPanel();
    expect(
      screen.queryByText("collections.pictures:3"),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /^#/ })).toHaveLength(3),
    );
    expect(
      screen.getAllByRole("button", { name: /^#/ }).map((b) => b.textContent),
    ).toEqual(["#3", "#2", "#1"]);
    expect(getPicturesFromId).toHaveBeenCalledTimes(1);
  });

  it("opens a favorite in the gallery overlay, and closes it", async () => {
    favoriteStore.setFavoritesId([1, 2]);
    renderPanel();
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /^#/ })).toHaveLength(2),
    );
    fireEvent.click(screen.getByRole("button", { name: "#1" }));
    expect(screen.getByText("overlay key1")).toBeInTheDocument();
    fireEvent.click(screen.getByText("close overlay"));
    expect(screen.queryByText("overlay key1")).not.toBeInTheDocument();
  });

  it("browses the favorites from the overlay, in the order of the grid", async () => {
    favoriteStore.setFavoritesId([1, 2, 3]);
    renderPanel();
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /^#/ })).toHaveLength(3),
    );
    fireEvent.click(screen.getByRole("button", { name: "#3" }));
    expect(screen.getByText("overlay key3")).toBeInTheDocument();
    expect(screen.queryByText("previous picture")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("next picture"));
    expect(screen.getByText("overlay key2")).toBeInTheDocument();
    fireEvent.click(screen.getByText("next picture"));
    expect(screen.getByText("overlay key1")).toBeInTheDocument();
    expect(screen.queryByText("next picture")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("previous picture"));
    expect(screen.getByText("overlay key2")).toBeInTheDocument();
  });

  it("says when there is no favorite", () => {
    favoriteStore.setFavoritesId([]);
    renderPanel();
    expect(screen.getByText("favorites.empty")).toBeInTheDocument();
  });

  it("removes a picture from the favorites, without fetching again", async () => {
    favoriteStore.setFavoritesId([1, 2]);
    renderPanel();
    await waitFor(() =>
      expect(screen.getAllByLabelText("favorites.remove")).toHaveLength(2),
    );
    fireEvent.click(screen.getAllByLabelText("favorites.remove")[0]);
    await waitFor(() =>
      expect(screen.getAllByLabelText("favorites.remove")).toHaveLength(1),
    );
    expect(patchUser).toHaveBeenCalledWith({ favorites: [1] });
    expect(getPicturesFromId).toHaveBeenCalledTimes(1);
  });

  it("switches to the collections from the shared header", () => {
    favoriteStore.setFavoritesId([]);
    renderPanel();
    fireEvent.click(
      screen.getByRole("button", { name: "personal.collections" }),
    );
    expect(screen.getByText("collections page")).toBeInTheDocument();
  });

  it("closes", () => {
    favoriteStore.setFavoritesId([]);
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "personal.close" }));
    expect(screen.getByText("gallery page")).toBeInTheDocument();
  });
});
