import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock("../../store/calls/getSinglePicture", () => ({
  getSinglePicture: jest.fn(),
}));
jest.mock("../../helpers/picture/getPictureUrl", () => ({
  getPictureUrl: jest.fn().mockResolvedValue("http://img/1.jpg"),
}));
jest.mock("../../helpers/picture/preloadImage", () => ({
  preloadImage: jest.fn().mockResolvedValue("http://img/1.jpg"),
}));

import { GalleryOverlaySimple } from "../../component/GalleryOverlay/GalleryOverlaySimple";
import { getSinglePicture } from "../../store/calls/getSinglePicture";
import { ApiError } from "../../helpers/errors";

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/:key" element={<GalleryOverlaySimple />} />
      </Routes>
    </MemoryRouter>,
  );

describe("GalleryOverlaySimple", () => {
  beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it("shows the picture of the key", async () => {
    (getSinglePicture as jest.Mock).mockResolvedValue({ id: 7, key: "k7" });
    renderAt("/k7");
    expect(await screen.findByAltText("7")).toHaveAttribute(
      "src",
      "http://img/1.jpg",
    );
  });

  it("shows the 404 page when no picture has the key", async () => {
    (getSinglePicture as jest.Mock).mockRejectedValue(
      new ApiError("notFound", "Picture key nope not found", 404),
    );
    renderAt("/nope");
    expect(await screen.findByTestId("not-found")).toBeInTheDocument();
    expect(screen.getByText("notFound.picture")).toBeInTheDocument();
  });

  it("says what went wrong when the picture could not be loaded", async () => {
    (getSinglePicture as jest.Mock).mockRejectedValue(new ApiError("server"));
    renderAt("/k7");
    expect(await screen.findByTestId("errorState")).toHaveAttribute(
      "data-error-kind",
      "server",
    );
  });

  it("browses a list with the arrows, the keys and a swipe", async () => {
    (getSinglePicture as jest.Mock).mockResolvedValue({ id: 7, key: "k7" });
    const onPrevious = jest.fn();
    const onNext = jest.fn();
    const close = jest.fn();
    render(
      <MemoryRouter>
        <GalleryOverlaySimple
          picKey="k7"
          setShowSingleGallery={close}
          onPrevious={onPrevious}
          onNext={onNext}
        />
      </MemoryRouter>,
    );
    await screen.findByAltText("7");
    fireEvent.click(screen.getByRole("button", { name: "overlay.next" }));
    fireEvent.click(screen.getByRole("button", { name: "overlay.previous" }));
    fireEvent.keyDown(document, { key: "ArrowRight" });
    fireEvent.keyDown(document, { key: "ArrowLeft" });
    const overlay = document.querySelector(".overlay__overlay");
    fireEvent.touchStart(overlay, { targetTouches: [{ clientX: 200 }] });
    fireEvent.touchMove(overlay, { targetTouches: [{ clientX: 100 }] });
    fireEvent.touchEnd(overlay);
    expect(onNext).toHaveBeenCalledTimes(3);
    expect(onPrevious).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(close).toHaveBeenCalledWith(false);
  });

  it("shows no arrow at the end of the list", async () => {
    (getSinglePicture as jest.Mock).mockResolvedValue({ id: 7, key: "k7" });
    render(
      <MemoryRouter>
        <GalleryOverlaySimple picKey="k7" setShowSingleGallery={jest.fn()} />
      </MemoryRouter>,
    );
    await screen.findByAltText("7");
    expect(
      screen.queryByRole("button", { name: "overlay.next" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "overlay.previous" }),
    ).not.toBeInTheDocument();
  });
});
