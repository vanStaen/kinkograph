import "../mocks/matchMedia";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock("../../store/calls/adultSuspects", () => ({
  getAdultSuspects: jest.fn(),
  patchAdultChecked: jest.fn().mockResolvedValue({ updated: 1 }),
}));
jest.mock("../../store/calls/getManagedPictures", () => ({
  patchPicturesBulk: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../helpers/picture/getPictureUrl", () => ({
  getPictureUrl: jest.fn().mockResolvedValue("https://s3/full.jpg"),
}));

import {
  ADULT_PAGE_SIZE,
  AdultAdmin,
  describeReason,
} from "../../pages/Admin/AdultAdmin/AdultAdmin";
import {
  getAdultSuspects,
  patchAdultChecked,
} from "../../store/calls/adultSuspects";
import { patchPicturesBulk } from "../../store/calls/getManagedPictures";

const SUSPECTS = [
  {
    id: 12,
    key: "k12",
    userId: 1,
    tags: '["Nude","Rope"]',
    score: 0.95,
    reasons: [{ type: "keyword", tag: "Nude", word: "nude" }],
    thumbUrl: "https://s3/thumb-12.jpg",
  },
  {
    id: 7,
    key: "k7",
    userId: 1,
    tags: '["Latex"]',
    score: 0.6,
    reasons: [
      { type: "tag", tag: "Latex", adult: 6, total: 8 },
      { type: "similar", id: 3, similarity: 94 },
    ],
    thumbUrl: "https://s3/thumb-7.jpg",
  },
];

describe("AdultAdmin", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getAdultSuspects as jest.Mock).mockResolvedValue({
      pictures: SUSPECTS,
      total: SUSPECTS.length,
    });
  });

  it("lists the suggested pictures, with their score and why", async () => {
    render(<AdultAdmin />);
    expect(await screen.findByText("2 pictures to check")).toBeInTheDocument();
    expect(screen.getByTestId("adult-suspect-12")).toBeInTheDocument();
    expect(screen.getByText("95%")).toBeInTheDocument();
    expect(screen.getByText('Tag "Nude"')).toBeInTheDocument();
    expect(screen.getByText('"Latex": 6/8 are 18+')).toBeInTheDocument();
    expect(screen.getByText("94% like #3")).toBeInTheDocument();
  });

  it("flags a picture 18+, which leaves the list", async () => {
    render(<AdultAdmin />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Mark picture #12 18+" }),
    );
    await waitFor(() =>
      expect(screen.queryByTestId("adult-suspect-12")).not.toBeInTheDocument(),
    );
    expect(patchPicturesBulk).toHaveBeenCalledWith([12], { isAdult: true });
    expect(screen.getByText("1 picture to check")).toBeInTheDocument();
  });

  it("confirms a picture is not 18+, which leaves the list", async () => {
    render(<AdultAdmin />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Picture #7 is not 18+" }),
    );
    await waitFor(() =>
      expect(screen.queryByTestId("adult-suspect-7")).not.toBeInTheDocument(),
    );
    expect(patchAdultChecked).toHaveBeenCalledWith([7]);
  });

  it("flags the selected pictures at once", async () => {
    render(<AdultAdmin />);
    fireEvent.click(await screen.findByText("Select page"));
    fireEvent.click(screen.getByRole("button", { name: "Mark 18+" }));
    await waitFor(() =>
      expect(patchPicturesBulk).toHaveBeenCalledWith([12, 7], {
        isAdult: true,
      }),
    );
    expect(await screen.findByText(/No picture to check/)).toBeInTheDocument();
  });

  it("loads one page at a time", async () => {
    (getAdultSuspects as jest.Mock).mockResolvedValue({
      pictures: SUSPECTS,
      total: 500,
    });
    render(<AdultAdmin />);
    expect(
      await screen.findByText("500 pictures to check"),
    ).toBeInTheDocument();
    expect(getAdultSuspects).toHaveBeenCalledWith(1, ADULT_PAGE_SIZE);

    fireEvent.click(
      document.querySelector(".ant-pagination-item-2 a") as Element,
    );
    await waitFor(() =>
      expect(getAdultSuspects).toHaveBeenLastCalledWith(2, ADULT_PAGE_SIZE),
    );
  });

  it("refills the page once pictures are decided", async () => {
    (getAdultSuspects as jest.Mock).mockResolvedValue({
      pictures: SUSPECTS,
      total: 500,
    });
    render(<AdultAdmin />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Picture #7 is not 18+" }),
    );
    await waitFor(() => expect(getAdultSuspects).toHaveBeenCalledTimes(2));
    expect(getAdultSuspects).toHaveBeenLastCalledWith(1, ADULT_PAGE_SIZE);
  });

  it("describes each kind of reason", () => {
    expect(describeReason({ type: "keyword", tag: "Sex", word: "sex" })).toBe(
      'Tag "Sex"',
    );
    expect(describeReason({ type: "similar", id: 4, similarity: 91 })).toBe(
      "91% like #4",
    );
  });
});
