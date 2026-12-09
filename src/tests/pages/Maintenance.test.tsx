import "../mocks/matchMedia";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en-US", changeLanguage: jest.fn() },
  }),
}));

jest.mock("../../store/authStore", () => ({
  authStore: {
    hasAccess: false,
    isGuest: false,
    login: jest.fn(),
    logout: jest.fn(),
    setHasAccess: jest.fn(),
    setIsGuest: jest.fn(),
  },
}));

import { Maintenance } from "../../pages/Maintenance/Maintenance";
import { authStore } from "../../store/authStore";
import { maintenanceStore } from "../../store/maintenanceStore";

const auth = authStore as unknown as {
  hasAccess: boolean;
  isGuest: boolean;
  login: jest.Mock;
  logout: jest.Mock;
  setHasAccess: jest.Mock;
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <Maintenance />
    </MemoryRouter>,
  );

describe("Maintenance page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auth.hasAccess = false;
    auth.isGuest = false;
    maintenanceStore.setState({ enabled: true, message: "", since: null });
  });

  it("tells the gallery is offline, in the layout of the welcome page", () => {
    const { container } = renderPage();
    expect(screen.getByText("kinkograph")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "maintenance.title",
    );
    expect(screen.getByText("maintenance.text")).toBeInTheDocument();
    // Dark whatever the theme, without the links to the other pages
    expect(container.querySelector('[data-theme="dark"]')).toContainElement(
      container.querySelector(".authLayout"),
    );
    expect(container.querySelector(".authLayout__footer")).toBeNull();
    expect(
      container.querySelector(".maintenance__illustration"),
    ).not.toBeNull();
  });

  it("shows the message of the admin", () => {
    maintenanceStore.setState({
      enabled: true,
      message: "Back around 14:00",
      since: null,
    });
    renderPage();
    expect(screen.getByText("Back around 14:00")).toBeInTheDocument();
    expect(screen.getByText("maintenance.messageFrom")).toBeInTheDocument();
  });

  it("has no message box without a message", () => {
    renderPage();
    expect(screen.queryByText("maintenance.messageFrom")).toBeNull();
  });

  it("opens the login form in place, and goes back", () => {
    renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: "maintenance.adminLogin" }),
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "login.welcomeBack",
    );
    expect(screen.getByLabelText("login.password")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /maintenance.back/ }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "maintenance.title",
    );
  });

  it("logs in an admin from the form", async () => {
    auth.login.mockResolvedValue(undefined);
    renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: "maintenance.adminLogin" }),
    );
    fireEvent.change(screen.getByLabelText("login.emailOrUsername"), {
      target: { value: "admin" },
    });
    fireEvent.change(screen.getByLabelText("login.password"), {
      target: { value: "secret" },
    });
    fireEvent.click(screen.getByRole("button", { name: "login.logMeIn" }));
    await waitFor(() =>
      expect(auth.login).toHaveBeenCalledWith(null, "admin", "secret", true),
    );
  });

  it("lets a logged in user who is no admin log out", async () => {
    auth.hasAccess = true;
    auth.logout.mockResolvedValue(undefined);
    renderPage();
    expect(screen.getByText("maintenance.notAdmin")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "maintenance.logout" }));
    await waitFor(() => expect(auth.setHasAccess).toHaveBeenCalledWith(false));
    expect(auth.logout).toHaveBeenCalled();
  });
});
