import "../mocks/matchMedia";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";

import { PictureContextMenu } from "../../component/PictureContextMenu/PictureContextMenu";
import { authStore } from "../../store/authStore";
import { collectionStore } from "../../store/collectionStore";
import { favoriteStore } from "../../store/favoriteStore";
import { toast } from "../../helpers/toast";

jest.mock("../../helpers/toast", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock("../../store/calls/patchCollection", () => ({
  patchCollection: jest.fn().mockResolvedValue({}),
}));

// antd's dropdown measures its popup
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const renderMenu = (onClick = jest.fn()) =>
  render(
    <PictureContextMenu pictureId={7}>
      <div className="thumb" onClick={onClick}>
        picture 7
      </div>
    </PictureContextMenu>,
  );

const backdrop = () => document.querySelector(".pictureContextMenu__backdrop");

describe("PictureContextMenu", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    authStore.setIsGuest(false);
    favoriteStore.setFavoritesId([]);
    collectionStore.setCollections([
      { id: 1, title: "Outdoor", pictures: [] },
    ] as never);
  });

  test("opens on a right click, under the picture, the rest blurred", () => {
    renderMenu();
    expect(screen.queryByText("Outdoor")).toBeNull();
    fireEvent.contextMenu(screen.getByText("picture 7"));
    expect(screen.getByText("Outdoor")).toBeTruthy();
    expect(screen.getByText("#7")).toBeTruthy();
    expect(backdrop()).not.toBeNull();
    expect(screen.getByText("picture 7").className).toContain(
      "pictureContextMenu__open",
    );
    expect(
      document.querySelector(".ant-dropdown-placement-bottomLeft"),
    ).not.toBeNull();
  });

  test("closes on a click on the backdrop", () => {
    renderMenu();
    fireEvent.contextMenu(screen.getByText("picture 7"));
    fireEvent.click(backdrop() as Element);
    expect(backdrop()).toBeNull();
    expect(screen.getByText("picture 7").className).not.toContain(
      "pictureContextMenu__open",
    );
  });

  test("closes on a click on the picture, which still gets the click", () => {
    const onClick = jest.fn();
    renderMenu(onClick);
    fireEvent.contextMenu(screen.getByText("picture 7"));
    fireEvent.click(screen.getByText("picture 7"));
    expect(backdrop()).toBeNull();
    expect(onClick).toHaveBeenCalled();
  });

  test("a click anywhere on a collection's row adds the picture", () => {
    renderMenu();
    fireEvent.contextMenu(screen.getByText("picture 7"));
    const row = screen.getByText("Outdoor").closest("li") as Element;
    fireEvent.click(row);
    expect(collectionStore.collections[0].pictures).toEqual([7]);
    expect(backdrop()).toBeNull();
  });

  test("the toast names the collection the picture was added to", () => {
    const success = toast.success as jest.Mock;
    renderMenu();
    fireEvent.contextMenu(screen.getByText("picture 7"));
    fireEvent.click(screen.getByText("Outdoor").closest("li") as Element);
    const { container } = render(<>{success.mock.calls[0][0]}</>);
    expect(container.textContent).toBe("Photo added to Outdoor");
  });

  test("guests get no menu", () => {
    authStore.setIsGuest(true);
    renderMenu();
    fireEvent.contextMenu(screen.getByText("picture 7"));
    expect(backdrop()).toBeNull();
    expect(screen.queryByText("Outdoor")).toBeNull();
  });
});
