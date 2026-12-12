import "../mocks/matchMedia";
import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock("../../store/calls/getManagedPictures", () => ({
  getManagedPictures: jest.fn(),
  patchPicturesBulk: jest.fn(),
}));
jest.mock("../../store/calls/getTags", () => ({
  getTags: jest.fn().mockResolvedValue([{ tag: "Rope" }, { tag: "Latex" }]),
  getFilteredTags: jest.fn().mockResolvedValue([
    { tag: "Rope", occur: 12 },
    { tag: "Latex", occur: 3 },
  ]),
}));
jest.mock("../../store/calls/postTag", () => ({
  postTag: jest.fn().mockResolvedValue({ value: "success" }),
}));
jest.mock("../../store/calls/patchPicture", () => ({
  patchPicture: jest.fn().mockResolvedValue(null),
}));
jest.mock("../../store/calls/patchPictureAdult", () => ({
  patchPictureAdult: jest.fn().mockResolvedValue(null),
}));
jest.mock("../../helpers/picture/getPictureUrl", () => ({
  getPictureUrl: jest.fn().mockResolvedValue("https://s3/full.jpg"),
}));

import {
  DEFAULT_PAGE_SIZE,
  PicAdmin,
} from "../../pages/Admin/PicAdmin/PicAdmin";
import {
  getManagedPictures,
  patchPicturesBulk,
} from "../../store/calls/getManagedPictures";
import { getPictureUrl } from "../../helpers/picture/getPictureUrl";
import { patchPicture } from "../../store/calls/patchPicture";
import { patchPictureAdult } from "../../store/calls/patchPictureAdult";
import { postTag } from "../../store/calls/postTag";

const makePictures = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: from - i,
    key: `key-${from - i}`,
    tags: '["Rope"]',
    adult_content: false,
    thumbUrl: `https://s3/thumb-${from - i}.jpg`,
  }));

// antd's tag picker measures its tags
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.assign(globalThis, { ResizeObserver: ResizeObserverStub });

// antd's tag picker and grid are slow to render in jsdom, more so when every
// suite runs at once on CI: the default 5s timeout made tests here flaky
jest.setTimeout(30000);

describe("PicAdmin", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("loads one page of pictures, with their thumbnails already signed", async () => {
    (getManagedPictures as jest.Mock).mockResolvedValue({
      pictures: makePictures(500, DEFAULT_PAGE_SIZE),
      total: 500,
    });

    render(<PicAdmin />);

    expect(await screen.findByText("500 pictures")).toBeInTheDocument();
    expect(screen.getAllByTestId(/pic-admin-card-/)).toHaveLength(
      DEFAULT_PAGE_SIZE,
    );
    expect(getManagedPictures).toHaveBeenCalledTimes(1);
    expect(getManagedPictures).toHaveBeenCalledWith(1, DEFAULT_PAGE_SIZE, {
      tag: null,
      adult: "all",
      id: null,
    });
    // No request per picture
    expect(getPictureUrl).not.toHaveBeenCalled();
    expect(screen.getByRole("img", { name: "#500" }).getAttribute("src")).toBe(
      "https://s3/thumb-500.jpg",
    );
  });

  it("loads the next page on demand", async () => {
    (getManagedPictures as jest.Mock).mockResolvedValue({
      pictures: makePictures(500, DEFAULT_PAGE_SIZE),
      total: 500,
    });

    render(<PicAdmin />);
    await screen.findByText("500 pictures");

    fireEvent.click(
      document.querySelector(".ant-pagination-item-2 a") as Element,
    );
    await waitFor(() =>
      expect(getManagedPictures).toHaveBeenLastCalledWith(
        2,
        DEFAULT_PAGE_SIZE,
        expect.anything(),
      ),
    );
  });

  it("filters by 18+ flag and by id, from the first page", async () => {
    (getManagedPictures as jest.Mock).mockResolvedValue({
      pictures: makePictures(10, 2),
      total: 2,
    });

    render(<PicAdmin />);
    await screen.findByText("2 pictures");

    fireEvent.click(screen.getByText("Not 18+"));
    await waitFor(() =>
      expect(getManagedPictures).toHaveBeenLastCalledWith(
        1,
        DEFAULT_PAGE_SIZE,
        expect.objectContaining({ adult: "no" }),
      ),
    );

    const idInput = screen.getByPlaceholderText("Picture id");
    fireEvent.change(idInput, { target: { value: "#10" } });
    expect(idInput).toHaveValue("10");
    fireEvent.keyDown(idInput, { key: "Enter", code: "Enter", keyCode: 13 });
    await waitFor(() =>
      expect(getManagedPictures).toHaveBeenLastCalledWith(
        1,
        DEFAULT_PAGE_SIZE,
        expect.objectContaining({ adult: "no", id: 10 }),
      ),
    );
  });

  it("toggles the 18+ flag of a picture", async () => {
    (getManagedPictures as jest.Mock).mockResolvedValue({
      pictures: makePictures(10, 1),
      total: 1,
    });

    render(<PicAdmin />);
    fireEvent.click(await screen.findByLabelText("18+ picture #10"));

    await waitFor(() =>
      expect(patchPictureAdult).toHaveBeenCalledWith(true, 10),
    );
    expect(await screen.findByText("18+", { selector: "span" })).toBeVisible();
  });

  it("switches the 18+ flag with a click on the picture, in the Toggle 18+ mode", async () => {
    (getManagedPictures as jest.Mock).mockResolvedValue({
      pictures: makePictures(10, 2),
      total: 2,
    });

    render(<PicAdmin />);
    await screen.findByText("2 pictures");
    fireEvent.click(screen.getByText("Toggle 18+"));

    // No selection in this mode
    expect(
      screen.queryByLabelText("Select picture #10"),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("img", { name: "#10" }));
    await waitFor(() =>
      expect(patchPictureAdult).toHaveBeenCalledWith(true, 10),
    );
    await waitFor(() =>
      expect(screen.getByTestId("pic-admin-card-10")).toHaveClass(
        "picAdminCard--adult",
      ),
    );
    expect(screen.getByTestId("pic-admin-card-9")).not.toHaveClass(
      "picAdminCard--adult",
    );
    expect(
      screen.queryByRole("region", { name: "Bulk actions" }),
    ).not.toBeInTheDocument();

    // A second click switches it back
    fireEvent.click(screen.getByRole("img", { name: "#10" }));
    await waitFor(() =>
      expect(patchPictureAdult).toHaveBeenLastCalledWith(false, 10),
    );
  });

  it("adds a tag to the selected pictures in one request", async () => {
    (getManagedPictures as jest.Mock).mockResolvedValue({
      pictures: makePictures(10, 3),
      total: 3,
    });
    (patchPicturesBulk as jest.Mock).mockResolvedValue([
      { id: 10, tags: '["Rope","Latex"]', adult_content: false },
      { id: 9, tags: '["Rope","Latex"]', adult_content: false },
    ]);

    render(<PicAdmin />);
    // A click on the picture selects it, like its checkbox
    fireEvent.click(await screen.findByRole("img", { name: "#10" }));
    fireEvent.click(screen.getByLabelText("Select picture #9"));

    const bulkBar = screen.getByRole("region", { name: "Bulk actions" });
    expect(within(bulkBar).getByText("2 selected")).toBeInTheDocument();
    const input = within(bulkBar).getByRole("combobox");
    fireEvent.change(input, { target: { value: "Latex," } });
    fireEvent.click(within(bulkBar).getByRole("button", { name: /Add tags/ }));

    await waitFor(() =>
      expect(patchPicturesBulk).toHaveBeenCalledWith([10, 9], {
        addTags: ["Latex"],
      }),
    );
    expect(postTag).not.toHaveBeenCalled();
    expect(patchPicture).not.toHaveBeenCalled();
  });

  it("replaces the participants of the selected pictures", async () => {
    (getManagedPictures as jest.Mock).mockResolvedValue({
      pictures: makePictures(10, 2),
      total: 2,
    });
    (patchPicturesBulk as jest.Mock).mockResolvedValue([
      { id: 10, tags: '["Rope","FF"]', adult_content: false },
    ]);

    render(<PicAdmin />);
    fireEvent.click(await screen.findByLabelText("Select picture #10"));
    const bulkBar = screen.getByRole("region", { name: "Bulk actions" });
    const set = within(bulkBar).getByRole("button", {
      name: /Set participants/,
    });
    expect(set).toBeDisabled();
    fireEvent.click(within(bulkBar).getByRole("radio", { name: "FF" }));
    fireEvent.click(set);

    await waitFor(() =>
      expect(patchPicturesBulk).toHaveBeenCalledWith([10], {
        addTags: ["FF"],
        removeTags: ["MF", "MFF", "MMF", "MMMF", "FFF", "FFF+", "M", "F"],
      }),
    );
  });

  it("needs the participants to save the tags of a picture", async () => {
    (getManagedPictures as jest.Mock).mockResolvedValue({
      pictures: makePictures(10, 1),
      total: 1,
    });

    render(<PicAdmin />);
    const card = await screen.findByTestId("pic-admin-card-10");
    fireEvent.click(within(card).getByRole("radio", { name: "MMF" }));
    fireEvent.click(within(card).getByRole("button", { name: /Save/ }));

    await waitFor(() =>
      expect(patchPicture).toHaveBeenCalledWith(["MMF", "Rope"], 10),
    );
  });

  it("drops the pictures left without tags (back to moderation)", async () => {
    (getManagedPictures as jest.Mock).mockResolvedValue({
      pictures: makePictures(10, 2),
      total: 2,
    });
    (patchPicturesBulk as jest.Mock).mockResolvedValue([
      { id: 10, tags: "[]", adult_content: false, tags_missing: true },
    ]);

    render(<PicAdmin />);
    fireEvent.click(await screen.findByLabelText("Select picture #10"));
    const bulkBar = screen.getByRole("region", { name: "Bulk actions" });
    fireEvent.change(within(bulkBar).getByRole("combobox"), {
      target: { value: "Rope," },
    });
    fireEvent.click(
      within(bulkBar).getByRole("button", { name: /Remove tags/ }),
    );

    await waitFor(() =>
      expect(screen.queryByTestId("pic-admin-card-10")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("1 picture")).toBeInTheDocument();
  });

  it("says when no picture matches", async () => {
    (getManagedPictures as jest.Mock).mockResolvedValue({
      pictures: [],
      total: 0,
    });

    render(<PicAdmin />);
    expect(
      await screen.findByText("No picture matches these filters."),
    ).toBeInTheDocument();
  });
});
