import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { Footer } from "../../component/Footer/Footer";

describe("Footer", () => {
  it("links to the legal pages", () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );
    const links = {
      "footer.about": "/info",
      "footer.terms": "/service",
      "footer.privacy": "/privacy",
      "footer.impressum": "/impressum",
    };
    for (const [name, href] of Object.entries(links)) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  });

  it("shows the copyright of the current year", () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );
    expect(
      screen.getByText(`© ${new Date().getFullYear()} kinkograph`),
    ).toBeInTheDocument();
  });
});
