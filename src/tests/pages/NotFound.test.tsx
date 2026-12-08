import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { NotFound } from "../../pages/NotFound/NotFound";

describe("NotFound", () => {
  it("shows a big 404 and says the page doesn't exist", () => {
    render(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "404" })).toBeInTheDocument();
    expect(screen.getByText("notFound.title")).toBeInTheDocument();
    expect(screen.getByText("notFound.text")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "kinkograph" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("can say what doesn't exist", () => {
    render(
      <MemoryRouter>
        <NotFound message="This picture doesn't exist." />
      </MemoryRouter>,
    );
    expect(screen.getByText("This picture doesn't exist.")).toBeInTheDocument();
  });
});
