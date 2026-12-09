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
jest.mock("../../store/calls/getTagsMissing", () => ({
  getTagsMissing: jest.fn(),
  getTagsMissingCountAll: jest.fn(),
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
jest.mock("../../store/calls/deletePicture", () => ({
  deletePicture: jest.fn().mockResolvedValue(null),
}));
jest.mock("../../helpers/picture/getPictureUrl", () => ({
  getPictureUrl: jest.fn().mockResolvedValue("https://s3/thumb.jpg"),
}));

import {
  ModerationQueue,
  PAGE_SIZE,
} from "../../pages/Admin/Uploader/ModerationQueue/ModerationQueue";
import {
  getTagsMissing,
  getTagsMissingCountAll,
} from "../../store/calls/getTagsMissing";
import { patchPicture } from "../../store/calls/patchPicture";
import { patchPictureAdult } from "../../store/calls/patchPictureAdult";

const makePictures = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: from - i,
    key: `key-${from - i}`,
    original_name: `picture-${from - i}`,
    tags: null,
    adult_content: false,
  }));

// antd's tag picker measures its tags (maxTagCount="responsive")
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.assign(globalThis, { ResizeObserver: ResizeObserverStub });

describe("ModerationQueue", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("loads the queue page by page, until every picture is loaded", async () => {
    // Without IntersectionObserver (jsdom), the end of the list counts as
    // visible: the pages are loaded one after the other
    (getTagsMissingCountAll as jest.Mock).mockResolvedValue(PAGE_SIZE + 2);
    (getTagsMissing as jest.Mock)
      .mockResolvedValueOnce(makePictures(100, PAGE_SIZE))
      .mockResolvedValueOnce(makePictures(100 - PAGE_SIZE, 2));

    render(<ModerationQueue refreshKey={0} />);

    expect(
      await screen.findByText(
        `${PAGE_SIZE + 2} pictures waiting for moderation`,
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getAllByTestId(/moderation-card-/)).toHaveLength(
        PAGE_SIZE + 2,
      ),
    );
    expect(getTagsMissing).toHaveBeenNthCalledWith(1, PAGE_SIZE, 0);
    expect(getTagsMissing).toHaveBeenNthCalledWith(2, PAGE_SIZE, PAGE_SIZE);
    expect(getTagsMissing).toHaveBeenCalledTimes(2);
  });

  it("approves a picture with a quick tag, and takes it out of the queue", async () => {
    (getTagsMissingCountAll as jest.Mock).mockResolvedValue(2);
    (getTagsMissing as jest.Mock).mockResolvedValue(makePictures(10, 2));

    render(<ModerationQueue refreshKey={0} />);

    const card = await screen.findByTestId("moderation-card-10");
    fireEvent.click(await within(card).findByText("Rope"));
    fireEvent.click(within(card).getByRole("button", { name: /Approve/ }));

    await waitFor(() =>
      expect(patchPicture).toHaveBeenCalledWith(["Rope"], 10),
    );
    await waitFor(() =>
      expect(
        screen.queryByTestId("moderation-card-10"),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.getByText("1 picture waiting for moderation"),
    ).toBeInTheDocument();
  });

  it("tags and approves the selected pictures at once", async () => {
    (getTagsMissingCountAll as jest.Mock).mockResolvedValue(3);
    (getTagsMissing as jest.Mock).mockResolvedValue(makePictures(10, 3));

    render(<ModerationQueue refreshKey={0} />);

    fireEvent.click(await screen.findByLabelText("Select picture #10"));
    fireEvent.click(screen.getByLabelText("Select picture #9"));

    const bulkBar = screen.getByRole("region", { name: "Bulk actions" });
    expect(within(bulkBar).getByText("2 selected")).toBeInTheDocument();
    fireEvent.click(await within(bulkBar).findByText("Latex"));
    fireEvent.click(
      within(bulkBar).getByRole("button", { name: /Tag & approve/ }),
    );

    await waitFor(() => expect(patchPicture).toHaveBeenCalledTimes(2));
    expect(patchPicture).toHaveBeenCalledWith(["Latex"], 10);
    expect(patchPicture).toHaveBeenCalledWith(["Latex"], 9);
    await waitFor(() =>
      expect(screen.getAllByTestId(/moderation-card-/)).toHaveLength(1),
    );
    expect(screen.getByTestId("moderation-card-8")).toBeInTheDocument();
  });

  it("flags the selected pictures as adult content", async () => {
    (getTagsMissingCountAll as jest.Mock).mockResolvedValue(1);
    (getTagsMissing as jest.Mock).mockResolvedValue(makePictures(10, 1));

    render(<ModerationQueue refreshKey={0} />);

    fireEvent.click(await screen.findByLabelText("Select picture #10"));
    fireEvent.click(screen.getByRole("button", { name: "Mark 18+" }));

    await waitFor(() =>
      expect(patchPictureAdult).toHaveBeenCalledWith(true, 10),
    );
    expect(await screen.findByText("18+", { selector: "span" })).toBeVisible();
  });

  it("says when there is nothing to moderate", async () => {
    (getTagsMissingCountAll as jest.Mock).mockResolvedValue(0);
    (getTagsMissing as jest.Mock).mockResolvedValue([]);
    const onTotalChange = jest.fn();

    render(<ModerationQueue refreshKey={0} onTotalChange={onTotalChange} />);

    expect(
      await screen.findByText("Nothing to moderate: every picture is tagged."),
    ).toBeInTheDocument();
    expect(onTotalChange).toHaveBeenLastCalledWith(0);
  });
});
