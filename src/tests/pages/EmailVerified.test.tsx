import "../mocks/matchMedia";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const mockNavigate = jest.fn();

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en-US", changeLanguage: jest.fn() },
  }),
}));
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockNavigate,
}));
jest.mock("../../pages/EmailVerified/postEmailVerified", () => ({
  postEmailVerified: jest.fn(),
}));

import {
  EmailVerified,
  REDIRECT_DELAY_MS,
} from "../../pages/EmailVerified/EmailVerified";
import { postEmailVerified } from "../../pages/EmailVerified/postEmailVerified";

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/emailverify/the-code"]}>
      <Routes>
        <Route path="/emailverify/:verifyCode" element={<EmailVerified />} />
      </Routes>
    </MemoryRouter>,
  );

describe("EmailVerified Page", () => {
  beforeEach(() => jest.clearAllMocks());
  afterEach(() => jest.useRealTimers());

  it("verifies the email, then goes to the login page", async () => {
    jest.useFakeTimers();
    (postEmailVerified as jest.Mock).mockResolvedValue(true);
    renderPage();
    expect(screen.getByRole("heading")).toHaveTextContent(
      "login.verifyingEmail",
    );
    expect(postEmailVerified).toHaveBeenCalledWith("the-code");
    expect(
      await screen.findByRole("heading", { name: "login.emailVerified" }),
    ).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(REDIRECT_DELAY_MS));
    expect(mockNavigate).toHaveBeenCalledWith("/");
  });

  it("says when the email could not be verified", async () => {
    (postEmailVerified as jest.Mock).mockRejectedValue(new Error("Not found"));
    renderPage();
    expect(
      await screen.findByRole("heading", { name: "login.emailNotVerified" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "login.goToLogin" }));
    expect(mockNavigate).toHaveBeenCalledWith("/");
  });
});
