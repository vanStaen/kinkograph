import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options?.count === undefined ? key : `${key}:${options.count}`,
  }),
}));
jest.mock("../../store/calls/getCollections", () => ({
  getCollections: jest.fn(),
}));
jest.mock("../../store/calls/patchCollection", () => ({
  patchCollection: jest.fn().mockResolvedValue({}),
}));
jest.mock("../../store/calls/postCollection", () => ({
  postCollection: jest.fn(),
}));
jest.mock("../../store/calls/deleteCollection", () => ({
  deleteCollection: jest.fn().mockResolvedValue(true),
}));
jest.mock("../../store/calls/getPicturesFromId", () => ({
  getPicturesFromId: jest.fn(),
}));
jest.mock("../../helpers/picture/getPictureUrl", () => ({
  getPictureUrl: jest.fn().mockResolvedValue("https://s3/thumb.jpg"),
}));

import { CollectionsDrawer } from "../../component/CollectionsDrawer/CollectionsDrawer";
import { collectionStore } from "../../store/collectionStore";
import { pageStore } from "../../store/pageStore";
import { getPicturesFromId } from "../../store/calls/getPicturesFromId";
import { postCollection } from "../../store/calls/postCollection";
import { patchCollection } from "../../store/calls/patchCollection";

const renderDrawer = () =>
  render(
    <MemoryRouter>
      <CollectionsDrawer />
    </MemoryRouter>,
  );

describe("CollectionsDrawer", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    pageStore.setShowCollections(true);
    collectionStore.setLoading(false);
    collectionStore.setError(null);
    collectionStore.setCollections([
      {
        id: 1,
        uuid: "uuid-1",
        title: "Rope",
        pictures: [10, 11, 12, 13, 14],
        private: false,
      },
      { id: 2, uuid: "uuid-2", title: "Latex", pictures: [], private: true },
    ]);
    (getPicturesFromId as jest.Mock).mockImplementation(async (ids) =>
      ids.map((id: number) => ({ id, key: `key${id}` })),
    );
  });

  it("lists the collections, with their covers in one request", async () => {
    renderDrawer();
    expect(screen.getByText("collections.count:2")).toBeInTheDocument();
    expect(screen.getByText("Rope")).toBeInTheDocument();
    expect(screen.getByText("Latex")).toBeInTheDocument();
    expect(screen.getByText("collections.pictures:5")).toBeInTheDocument();
    await waitFor(() =>
      expect(getPicturesFromId).toHaveBeenCalledWith([10, 11, 12, 13]),
    );
    expect(getPicturesFromId).toHaveBeenCalledTimes(1);
  });

  it("says when there is no collection", () => {
    collectionStore.setCollections([]);
    renderDrawer();
    expect(screen.getByText("collections.empty")).toBeInTheDocument();
  });

  it("creates a collection and opens it", async () => {
    (postCollection as jest.Mock).mockResolvedValue({
      id: 3,
      uuid: "uuid-3",
      title: "Leather",
      pictures: [],
      private: false,
    });
    renderDrawer();
    fireEvent.click(screen.getByText("collections.new"));
    fireEvent.change(screen.getByLabelText("collections.namePlaceholder"), {
      target: { value: "  Leather " },
    });
    fireEvent.click(screen.getByText("collections.create"));
    await waitFor(() => expect(postCollection).toHaveBeenCalledWith("Leather"));
    expect(
      await screen.findByText("collections.emptyCollection"),
    ).toBeInTheDocument();
    expect(screen.getByText("Leather")).toBeInTheDocument();
  });

  it("opens a collection, and removes a picture from it", async () => {
    renderDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Rope" }));
    expect(await screen.findByLabelText("#14")).toBeInTheDocument();
    // The pictures past the cover are fetched when the collection is opened
    expect(getPicturesFromId).toHaveBeenLastCalledWith([14]);

    fireEvent.click(screen.getAllByLabelText("collections.removePicture")[0]);
    expect(patchCollection).toHaveBeenCalledWith(1, {
      pictures: [11, 12, 13, 14],
    });
    expect(screen.queryByLabelText("#10")).not.toBeInTheDocument();
    expect(screen.getByText("collections.pictures:4")).toBeInTheDocument();
  });

  it("makes a collection private", async () => {
    renderDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Rope" }));
    fireEvent.click(screen.getByRole("radio", { name: /collections.private/ }));
    expect(patchCollection).toHaveBeenCalledWith(1, { private: true });
    // No share link for a private collection
    expect(
      screen.queryByLabelText("collections.copyLink"),
    ).not.toBeInTheDocument();
  });

  it("goes back to the list", async () => {
    renderDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Latex" }));
    fireEvent.click(screen.getByLabelText("collections.back"));
    expect(screen.getByText("collections.new")).toBeInTheDocument();
  });
});
