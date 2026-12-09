import React from "react";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { Info } from "../../pages/Info/Info";
import { Service } from "../../pages/Service/Service";
import { Privacy } from "../../pages/Privacy/Privacy";
import { Impressum } from "../../pages/Impressum/Impressum";

const renderAt = (path: string, page: React.ReactElement) =>
  render(<MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>);

describe.each([
  ["/info", <Info key="info" />, /visual reference/],
  ["/service", <Service key="service" />, /Terms of Service/],
  ["/privacy", <Privacy key="privacy" />, /Privacy Policy/],
  ["/impressum", <Impressum key="impressum" />, /Impressum/],
])("Legal page %s", (path, page, title) => {
  it("has a title, a contact, the other legal pages and a way back", () => {
    renderAt(path, page);
    expect(
      screen.getByRole("heading", { level: 1, name: title }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "info@kinkograph.com" })[0],
    ).toHaveAttribute("href", "mailto:info@kinkograph.com");
    const legalNav = screen.getByRole("navigation", { name: "Legal" });
    expect(within(legalNav).getAllByRole("link")).toHaveLength(4);
    expect(
      screen.getByRole("link", { name: /Back to kinkograph/ }),
    ).toHaveAttribute("href", "/");
  });
});

describe("Terms of Service", () => {
  it("lists its numbered sections in a table of contents", () => {
    renderAt("/service", <Service />);
    const toc = screen.getByRole("navigation", { name: "Contents" });
    const takedown = within(toc).getByRole("link", {
      name: /Notices of illegal content and takedown/,
    });
    expect(takedown).toHaveAttribute("href", "#takedown");
    expect(document.getElementById("takedown")).not.toBeNull();
  });

  it("is linked to from the About page by the takedown section number", () => {
    renderAt("/info", <Info />);
    // The About page names the section: keep the number in step
    expect(screen.getByText(/section 8 of/)).toBeInTheDocument();
  });
});

describe("Privacy Policy", () => {
  it("names the controller, the right to object and the authority", () => {
    renderAt("/privacy", <Privacy />);
    expect(
      screen.getByRole("heading", { name: /Controller/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Right to object/)).toBeInTheDocument();
    expect(
      screen.getByText(/Berliner Beauftragte für Datenschutz/),
    ).toBeInTheDocument();
  });
});

describe("Impressum", () => {
  it("is in German, with the § 5 DDG details", () => {
    const { container } = renderAt("/impressum", <Impressum />);
    expect(container.querySelector(".legal")).toHaveAttribute("lang", "de");
    expect(
      screen.getByRole("heading", { name: "Angaben gemäß § 5 DDG" }),
    ).toBeInTheDocument();
  });
});
