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
jest.mock("../../store/calls/postSimilarFingerprint", () => ({
  postSimilarFingerprint: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../store/calls/postDuplicateFingerprint", () => ({
  postDuplicateFingerprint: jest.fn().mockResolvedValue([]),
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
import { postSimilarFingerprint } from "../../store/calls/postSimilarFingerprint";
import { postDuplicateFingerprint } from "../../store/calls/postDuplicateFingerprint";

const makePictures = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: from - i,
    key: `key-${from - i}`,
    original_name: `picture-${from - i}`,
    fingerprint: `fp-${from - i}`,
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
    // No approval before the participants are picked
    const approve = within(card).getByRole("button", { name: /Approve/ });
    expect(approve).toBeDisabled();
    fireEvent.click(within(card).getByRole("radio", { name: "MF" }));
    fireEvent.click(approve);

    await waitFor(() =>
      expect(patchPicture).toHaveBeenCalledWith(["MF", "Rope"], 10),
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
    const approve = within(bulkBar).getByRole("button", {
      name: /Tag & approve/,
    });
    expect(approve).toBeDisabled();
    fireEvent.click(within(bulkBar).getByRole("radio", { name: "FF" }));
    fireEvent.click(approve);

    await waitFor(() => expect(patchPicture).toHaveBeenCalledTimes(2));
    expect(patchPicture).toHaveBeenCalledWith(["FF", "Latex"], 10);
    expect(patchPicture).toHaveBeenCalledWith(["FF", "Latex"], 9);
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

  it("shows the picture alone in full screen, and leaves it with Escape", async () => {
    (getTagsMissingCountAll as jest.Mock).mockResolvedValue(1);
    (getTagsMissing as jest.Mock).mockResolvedValue(makePictures(10, 1));

    render(<ModerationQueue refreshKey={0} />);

    fireEvent.click(await screen.findByLabelText("Open picture #10"));
    const dialog = await screen.findByRole("dialog", { name: "Picture #10" });
    // Nothing but the picture and the close button
    expect(
      within(dialog).getByRole("img", { name: "picture-10" }),
    ).toBeTruthy();
    expect(within(dialog).getAllByRole("button")).toHaveLength(1);
    expect(within(dialog).queryByText(/similar/i)).not.toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    fireEvent.click(screen.getByLabelText("Open picture #10"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Close the full screen" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("shows the duplicate and similar pictures in the card, only when there are some", async () => {
    // 199/200 identical bits: 99 %
    const fp = "0".repeat(200);
    const nearlySame = "1" + "0".repeat(199);
    // 196/200 identical bits: 98 %
    const similarFp = "1111" + "0".repeat(196);
    (getTagsMissingCountAll as jest.Mock).mockResolvedValue(2);
    (getTagsMissing as jest.Mock).mockResolvedValue([
      { id: 10, key: "key-10", fingerprint: fp, tags: null },
      { id: 9, key: "key-9", fingerprint: "1".repeat(200), tags: null },
    ]);
    // The similar pictures include the exact duplicates
    (postSimilarFingerprint as jest.Mock).mockImplementation((id) =>
      Promise.resolve(
        id === 10
          ? [
              { id: 3, key: "key-3", fingerprint: similarFp },
              { id: 4, key: "key-4", fingerprint: fp },
              { id: 5, key: "key-5", fingerprint: nearlySame },
            ]
          : [],
      ),
    );
    (postDuplicateFingerprint as jest.Mock).mockImplementation((id) =>
      Promise.resolve(
        id === 10 ? [{ id: 4, key: "key-4", fingerprint: fp }] : [],
      ),
    );

    render(<ModerationQueue refreshKey={0} />);

    const similar = await screen.findByTestId("similar-10");
    expect(within(similar).getByText("Duplicate pictures (2)")).toBeTruthy();
    expect(within(similar).getByText("Similar picture (1)")).toBeTruthy();
    expect(
      within(similar).getAllByRole("button", { name: /Show similar picture/ }),
    ).toHaveLength(3);
    // And a badge on the thumbnail
    const card = screen.getByTestId("moderation-card-10");
    expect(within(card).getByText("Duplicate ×2")).toBeTruthy();

    // The original calls
    expect(postSimilarFingerprint).toHaveBeenCalledWith(10, 97, fp);
    expect(postDuplicateFingerprint).toHaveBeenCalledWith(10, fp);
    await waitFor(() =>
      expect(postSimilarFingerprint).toHaveBeenCalledTimes(2),
    );
    expect(screen.queryByTestId("similar-9")).not.toBeInTheDocument();

    fireEvent.click(
      within(similar).getByRole("button", { name: "Show similar picture #5" }),
    );
    expect(
      await screen.findByRole("dialog", { name: "Picture #5" }),
    ).toBeInTheDocument();
  });

  it("shows a loader while the first pictures are loading", async () => {
    (getTagsMissingCountAll as jest.Mock).mockResolvedValue(1);
    let resolvePage: (pictures: unknown[]) => void = () => {};
    (getTagsMissing as jest.Mock).mockReturnValue(
      new Promise((resolve) => {
        resolvePage = resolve;
      }),
    );

    render(<ModerationQueue refreshKey={0} />);

    expect(
      await screen.findByText("loading pictures for moderation"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/waiting for moderation/)).toBeNull();

    resolvePage(makePictures(10, 1));
    expect(
      await screen.findByText("1 picture waiting for moderation"),
    ).toBeInTheDocument();
    expect(screen.queryByText("loading pictures for moderation")).toBeNull();
  });

  it("shows every tag of a picture, without collapsing them", async () => {
    (getTagsMissingCountAll as jest.Mock).mockResolvedValue(1);
    (getTagsMissing as jest.Mock).mockResolvedValue([
      {
        id: 10,
        key: "key-10",
        fingerprint: "fp",
        tags: '["M","Naked","Rope","Latex"]',
      },
    ]);

    render(<ModerationQueue refreshKey={0} />);

    const card = await screen.findByTestId("moderation-card-10");
    // The participants tag is picked apart, the others in the tag input
    expect(within(card).getByRole("radio", { name: "M" })).toBeChecked();
    const selector = card.querySelector(".moderation__tagInput")!;
    expect(within(selector as HTMLElement).queryByText("M")).toBeNull();
    for (const tag of ["Naked", "Rope", "Latex"]) {
      expect(within(selector as HTMLElement).getByText(tag)).toBeTruthy();
    }
    expect(within(selector as HTMLElement).queryByText(/\+ \d/)).toBeNull();
  });
});
