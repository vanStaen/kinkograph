import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, string>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
  }),
}));

jest.mock("../../store/calls/getTags", () => ({
  getFilteredTags: jest.fn().mockResolvedValue([
    { tag: "Rope", occur: 12 },
    { tag: "Latex", occur: 3 },
  ]),
}));
jest.mock("../../store/calls/deleteTag", () => ({
  deleteTag: jest.fn().mockResolvedValue(null),
}));
jest.mock("../../store/calls/patchEditTag", () => ({
  patchEditTag: jest.fn(),
}));

import { TagAdmin } from "../../pages/Admin/TagAdmin/TagAdmin";
import { deleteTag } from "../../store/calls/deleteTag";

describe("TagAdmin", () => {
  it("asks for a confirmation before deleting a tag", async () => {
    render(<TagAdmin />);
    fireEvent.click(await screen.findByText("Rope"));
    fireEvent.click(await screen.findByText(/DELETE THIS TAG/));

    expect(
      (await screen.findAllByText('confirm.deleteTag {"tag":"Rope"}')).length,
    ).toBeGreaterThan(0);
    expect(deleteTag).not.toHaveBeenCalled();

    const okButton = Array.from(
      document.querySelectorAll<HTMLButtonElement>(".kgConfirm button"),
    ).find((button) => button.textContent === "confirm.delete")!;
    fireEvent.click(okButton);
    await waitFor(() => expect(deleteTag).toHaveBeenCalledWith("Rope"));
  });
});
