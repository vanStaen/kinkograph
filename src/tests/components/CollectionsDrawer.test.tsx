import "../mocks/matchMedia";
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
jest.mock("../../store/calls/collectionSharing", () => ({
  postCollaborator: jest.fn(),
  searchUsersToShareWith: jest.fn(),
  deleteCollaborator: jest.fn().mockResolvedValue(null),
  postCollectionPicture: jest.fn(),
  deleteCollectionPicture: jest.fn().mockResolvedValue({
    pictures: [11, 12, 13, 14],
  }),
}));
jest.mock("../../store/calls/getPicturesFromId", () => ({
  getPicturesFromId: jest.fn(),
}));
jest.mock("../../helpers/picture/getPictureUrl", () => ({
  getPictureUrl: jest.fn().mockResolvedValue("https://s3/thumb.jpg"),
}));

import { CollectionsPanel } from "../../component/CollectionsDrawer/CollectionsDrawer";
import { collectionStore } from "../../store/collectionStore";
import { getPicturesFromId } from "../../store/calls/getPicturesFromId";
import { postCollection } from "../../store/calls/postCollection";
import { patchCollection } from "../../store/calls/patchCollection";
import {
  deleteCollaborator,
  deleteCollectionPicture,
  postCollaborator,
  searchUsersToShareWith,
} from "../../store/calls/collectionSharing";

const renderDrawer = () =>
  render(
    <MemoryRouter>
      <CollectionsPanel />
    </MemoryRouter>,
  );

describe("CollectionsDrawer", () => {
  beforeEach(() => {
    jest.clearAllMocks();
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
    expect(deleteCollectionPicture).toHaveBeenCalledWith(1, 10);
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

  it("lets a friend it is shared with add and remove pictures, and leave", async () => {
    const owner = {
      id: 5,
      username: "olga",
      firstname: "Olga",
      lastname: null,
      avatarUrl: null,
    };
    collectionStore.setCollections([
      {
        id: 7,
        uuid: "uuid-7",
        title: "Shared rope",
        pictures: [10],
        private: true,
        isOwner: false,
        owner,
        collaborators: [],
      },
    ]);
    renderDrawer();
    expect(screen.getByText("collections.sharedBy")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Shared rope" }));
    expect(await screen.findByLabelText("#10")).toBeInTheDocument();
    // Neither rename, nor change who can see it, nor delete it
    expect(screen.queryByTitle("collections.rename")).not.toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("collections.delete"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("collections.shareWithFriend"),
    ).not.toBeInTheDocument();
    // But remove a picture
    expect(
      screen.getByLabelText("collections.removePicture"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("collections.leave"));
    fireEvent.click(await screen.findByText("confirm.leave"));
    await waitFor(() =>
      expect(deleteCollaborator).toHaveBeenCalledWith(7, "me"),
    );
    await waitFor(() => expect(collectionStore.collections).toHaveLength(0));
  });

  it("shows the owner who it is shared with, and shares it in a modal", async () => {
    const jane = {
      id: 6,
      username: "jane",
      firstname: "Jane",
      lastname: null,
      avatarUrl: null,
    };
    const max = {
      id: 8,
      username: "max",
      firstname: null,
      lastname: null,
      avatarUrl: null,
    };
    collectionStore.setCollections([
      {
        id: 1,
        uuid: "uuid-1",
        title: "Rope",
        pictures: [],
        private: false,
        isOwner: true,
        collaborators: [jane],
      },
    ]);
    (searchUsersToShareWith as jest.Mock).mockResolvedValue([jane, max]);
    (postCollaborator as jest.Mock).mockResolvedValue({
      id: 1,
      uuid: "uuid-1",
      title: "Rope",
      pictures: [],
      private: false,
      isOwner: true,
      collaborators: [jane, max],
    });
    renderDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Rope" }));
    // Who it is shared with, on the page
    expect(screen.getByText("Jane")).toBeInTheDocument();
    expect(
      screen.queryByLabelText("collections.searchUser"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("collections.share"));
    const search = await screen.findByLabelText("collections.searchUser");
    fireEvent.change(search, { target: { value: "ma" } });
    await waitFor(() =>
      expect(searchUsersToShareWith).toHaveBeenCalledWith("ma"),
    );
    // Jane already has it: only Max is offered
    fireEvent.click(await screen.findByText("@max"));
    expect(screen.queryAllByText("@jane")).toHaveLength(1);
    await waitFor(() => expect(postCollaborator).toHaveBeenCalledWith(1, 8));
    await waitFor(() =>
      expect(collectionStore.getCollection(1)?.collaborators).toHaveLength(2),
    );

    fireEvent.click(
      screen.getAllByLabelText("collections.removeCollaborator")[0],
    );
    expect(deleteCollaborator).toHaveBeenCalledWith(1, 6);
  });

  it("offers no share button to someone it is shared with", async () => {
    collectionStore.setCollections([
      {
        id: 7,
        uuid: "uuid-7",
        title: "Theirs",
        pictures: [],
        private: false,
        isOwner: false,
        collaborators: [],
      },
    ]);
    renderDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Theirs" }));
    expect(
      screen.queryByLabelText("collections.share"),
    ).not.toBeInTheDocument();
  });
});
