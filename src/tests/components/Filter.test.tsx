import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock("../../store/pictureStore", () => {
  const store = {
    filter: [] as string[],
    tags: [
      { tag: "Rope", occur: 12 },
      { tag: "Latex", occur: 40 },
      { tag: "Europe", occur: 5 },
    ],
    totalPictures: 0,
    isGalleryLoading: false,
    showOverlay: false,
    setFilter: jest.fn((filter: string[]) => {
      store.filter = filter;
    }),
    setIsTagInputActive: jest.fn(),
  };
  return { pictureStore: store };
});

import { pictureStore } from "../../store/pictureStore";
import { Filter } from "../../pages/Gallery/GalleryHeader/Filter/Filter";

const renderFilter = (tagInUrl?: string) =>
  render(
    <MemoryRouter>
      <Filter tagInUrl={tagInUrl} />
    </MemoryRouter>,
  );

describe("Filter", () => {
  beforeEach(() => {
    pictureStore.filter = [];
    jest.clearAllMocks();
    window.scrollTo = jest.fn();
  });

  it("opens with the search button and suggests the popular tags", async () => {
    const user = userEvent.setup();
    renderFilter();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "search.open" }));
    const input = await screen.findByRole("combobox");
    expect(input).toHaveFocus();
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Latex40", "Rope12", "Europe5"]);
  });

  it("adds the best match with Enter, whatever the case typed", async () => {
    const user = userEvent.setup();
    renderFilter();
    await user.click(screen.getByRole("button", { name: "search.open" }));
    await user.type(await screen.findByRole("combobox"), "rOp{Enter}");
    expect(pictureStore.setFilter).toHaveBeenCalledWith(["Rope"]);
  });

  it("moves through the suggestions with the arrows", async () => {
    const user = userEvent.setup();
    renderFilter();
    await user.click(screen.getByRole("button", { name: "search.open" }));
    await user.type(
      await screen.findByRole("combobox"),
      "{ArrowDown}{ArrowDown}{Enter}",
    );
    expect(pictureStore.setFilter).toHaveBeenCalledWith(["Europe"]);
  });

  it("shows the active tags as chips that can be removed", async () => {
    pictureStore.filter = ["Rope", "Latex"];
    const user = userEvent.setup();
    renderFilter();
    const [removeFirst] = screen.getAllByRole("button", {
      name: "search.removeTag",
    });
    await user.click(removeFirst);
    // Both chips share the mocked label: the first one is removed
    expect(pictureStore.setFilter).toHaveBeenCalledWith(["Latex"]);
  });

  it("removes the last tag with Backspace in an empty field", async () => {
    pictureStore.filter = ["Rope", "Latex"];
    const user = userEvent.setup();
    renderFilter();
    await user.type(screen.getByRole("combobox"), "{Backspace}");
    expect(pictureStore.setFilter).toHaveBeenCalledWith(["Rope"]);
  });

  it("opens with the / key", async () => {
    const user = userEvent.setup();
    renderFilter();
    await user.keyboard("/");
    expect(await screen.findByRole("combobox")).toHaveFocus();
  });

  it("offers a way back on the page of a tag", async () => {
    renderFilter("rope");
    expect(
      screen.getByRole("button", { name: "search.backToMain" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});
