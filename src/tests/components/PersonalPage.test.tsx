import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

jest.mock("../../store/authStore", () => ({
  authStore: { loading: false, hasAccess: true, isGuest: false },
}));

import { PersonalPage } from "../../component/PersonalSpace/PersonalPage";
import { authStore } from "../../store/authStore";

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/favorites"]}>
      <Routes>
        <Route
          path="/favorites"
          element={
            <PersonalPage>
              <div>favorites page</div>
            </PersonalPage>
          }
        />
        <Route path="/" element={<div>gallery page</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe("PersonalPage", () => {
  beforeEach(() => {
    Object.assign(authStore, {
      loading: false,
      hasAccess: true,
      isGuest: false,
    });
  });

  it("shows the page to a logged in user", () => {
    renderPage();
    expect(screen.getByText("favorites page")).toBeInTheDocument();
  });

  it("sends visitors back to the gallery", () => {
    Object.assign(authStore, { hasAccess: false });
    renderPage();
    expect(screen.getByText("gallery page")).toBeInTheDocument();
  });

  it("sends guests back to the gallery", () => {
    Object.assign(authStore, { isGuest: true });
    renderPage();
    expect(screen.getByText("gallery page")).toBeInTheDocument();
  });

  it("waits for the access check", () => {
    Object.assign(authStore, { loading: true, hasAccess: false });
    const { container } = renderPage();
    expect(container).toBeEmptyDOMElement();
  });
});
