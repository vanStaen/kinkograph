import "../mocks/matchMedia";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en-US", changeLanguage: jest.fn() },
  }),
}));

jest.mock("../../store/authStore", () => ({
  authStore: { hasAccess: false, login: jest.fn() },
}));
jest.mock("../../store/userStore", () => ({
  userStore: { fetchUserData: jest.fn() },
}));
jest.mock("../../store/calls/getPictures", () => ({
  getNewPicSinceDays: jest.fn().mockResolvedValue(0),
  getTotalPictures: jest.fn().mockResolvedValue(0),
}));
jest.mock("../../store/calls/getTags", () => ({
  getTagsCount: jest.fn().mockResolvedValue(0),
}));
jest.mock("../../helpers/checkMobileTablet", () => ({
  isMobileCheck: () => true,
  isMobileOrTabletCheck: () => false,
}));

import { Welcome } from "../../pages/Welcome/Welcome";

const renderWelcome = (signup = false) =>
  render(
    <MemoryRouter>
      <Welcome signup={signup} />
    </MemoryRouter>,
  );

const heading = () => screen.getByRole("heading", { level: 1 });

describe("Welcome Page", () => {
  it("shows the brand, the tagline and the login form", () => {
    renderWelcome();
    expect(screen.getByText("kinkograph")).toBeInTheDocument();
    expect(screen.getByText("welcome.tagline")).toBeInTheDocument();
    expect(heading()).toHaveTextContent("login.welcomeBack");
    expect(
      screen.getByRole("button", { name: "login.accessAsGuest" }),
    ).toBeInTheDocument();
  });

  it("stays dark whatever the theme", () => {
    const { container } = renderWelcome();
    expect(container.querySelector('[data-theme="dark"]')).toContainElement(
      container.querySelector(".authLayout"),
    );
  });

  it("switches between login, access code and sign up under the form", () => {
    renderWelcome();
    const switcher = document.querySelector(".authLayout__switch")!;
    expect(switcher).toContainElement(
      screen.getByRole("button", { name: "login.useCode" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "login.useCode" }));
    expect(heading()).toHaveTextContent("login.codeTitle");
    expect(screen.getAllByRole("textbox")).toHaveLength(6);

    fireEvent.click(screen.getByRole("button", { name: "login.useAccount" }));
    expect(heading()).toHaveTextContent("login.welcomeBack");

    fireEvent.click(screen.getByRole("button", { name: "login.signUp" }));
    expect(heading()).toHaveTextContent("login.signupTitle");
    fireEvent.click(screen.getByRole("button", { name: "login.login" }));
    expect(heading()).toHaveTextContent("login.welcomeBack");
  });

  it("opens on the sign up form on /signup", () => {
    renderWelcome(true);
    expect(heading()).toHaveTextContent("login.signupTitle");
  });

  it("links to the about, terms and privacy pages", () => {
    renderWelcome();
    expect(screen.getByRole("link", { name: "login.about" })).toHaveAttribute(
      "href",
      "/info",
    );
    expect(
      screen.getByRole("link", { name: "login.termsService" }),
    ).toHaveAttribute("href", "/service");
  });
});
