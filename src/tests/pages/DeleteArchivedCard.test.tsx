import "../mocks/matchMedia";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Modal } from "antd";

jest.mock("../../pages/Admin/Danger/archivedUsers", () => ({
  ARCHIVED_AGES: [30, 60, 120, 365],
  fetchArchivedCounts: jest.fn(),
  deleteArchivedUsers: jest.fn(),
}));

import { DeleteArchivedCard } from "../../pages/Admin/Danger/DeleteArchivedCard";
import {
  deleteArchivedUsers,
  fetchArchivedCounts,
} from "../../pages/Admin/Danger/archivedUsers";
import { ApiError } from "../../helpers/errors";

const mockCounts = fetchArchivedCounts as jest.Mock;
const mockDelete = deleteArchivedUsers as jest.Mock;

const COUNTS = { total: 5, counts: { 30: 4, 60: 2, 120: 1, 365: 0 } };

const dialogButton = (name: string) =>
  Array.from(
    document.querySelectorAll<HTMLButtonElement>(".kgConfirm button"),
  ).find((button) => button.textContent === name)!;

const renderCard = async (onDeleted = jest.fn()) => {
  mockCounts.mockResolvedValue(COUNTS);
  render(<DeleteArchivedCard onDeleted={onDeleted} />);
  await screen.findByText("4 archived accounts");
  return onDeleted;
};

describe("Danger tab: delete archived accounts", () => {
  beforeEach(() => jest.clearAllMocks());
  afterEach(() => Modal.destroyAll());

  it("shows how many accounts each age concerns", async () => {
    await renderCard();
    expect(screen.getByText("30 days (4)")).toBeInTheDocument();
    expect(screen.getByText("60 days (2)")).toBeInTheDocument();
    expect(screen.getByText("120 days (1)")).toBeInTheDocument();
    expect(screen.getByText("365 days (0)")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "4 archived accounts archived for more than 30 days, out of 5 archived",
    );
  });

  it("deletes the accounts of the chosen age, after a confirmation", async () => {
    mockDelete.mockResolvedValue({ days: 60, deleted: 2, failed: [] });
    const onDeleted = await renderCard();
    fireEvent.click(screen.getByText("60 days (2)"));
    fireEvent.click(
      screen.getByRole("button", { name: /Delete 2 archived accounts/ }),
    );
    expect(
      (await screen.findAllByText("Delete 2 archived accounts for good?"))
        .length,
    ).toBeGreaterThan(0);
    expect(mockDelete).not.toHaveBeenCalled();

    fireEvent.click(dialogButton("Delete for good"));
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith(60));
    expect(await screen.findByText("2 accounts deleted")).toBeInTheDocument();
    expect(onDeleted).toHaveBeenCalled();
    // The counts are loaded again
    expect(mockCounts).toHaveBeenCalledTimes(2);
  });

  it("reports the accounts that could not be deleted", async () => {
    mockDelete.mockResolvedValue({
      days: 30,
      deleted: 3,
      failed: [{ id: 9, username: "eve", error: "User not found" }],
    });
    await renderCard();
    fireEvent.click(
      screen.getByRole("button", { name: /Delete 4 archived accounts/ }),
    );
    await screen.findAllByText("Delete 4 archived accounts for good?");
    fireEvent.click(dialogButton("Delete for good"));
    expect(
      await screen.findByText("3 accounts deleted, 1 could not be deleted"),
    ).toBeInTheDocument();
    expect(screen.getByText("eve (#9): User not found")).toBeInTheDocument();
  });

  it("can't delete when no account is old enough", async () => {
    await renderCard();
    fireEvent.click(screen.getByText("365 days (0)"));
    expect(
      screen.getByRole("button", { name: /Delete 0 archived accounts/ }),
    ).toBeDisabled();
  });

  it("tells why the deletion failed", async () => {
    mockDelete.mockRejectedValue(new ApiError("server", "Internal error", 500));
    const onDeleted = await renderCard();
    fireEvent.click(
      screen.getByRole("button", { name: /Delete 4 archived accounts/ }),
    );
    await screen.findAllByText("Delete 4 archived accounts for good?");
    fireEvent.click(dialogButton("Delete for good"));
    expect(
      await screen.findByText(
        "The archived accounts could not be loaded or deleted",
      ),
    ).toBeInTheDocument();
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
