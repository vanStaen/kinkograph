import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { Impressum } from "../../pages/Impressum/Impressum";

describe("Impressum", () => {
  it("shows the legal notice with a contact and a way back", () => {
    render(
      <MemoryRouter>
        <Impressum />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { name: /Impressum/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "info@kinkograph.com" }),
    ).toHaveAttribute("href", "mailto:info@kinkograph.com");
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});
