import React from "react";
import { render, screen } from "@testing-library/react";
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
});
