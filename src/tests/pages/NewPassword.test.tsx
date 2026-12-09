import "../mocks/matchMedia";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { notification } from "antd";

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
jest.mock("../../pages/NewPassword/postTokenVerify", () => ({
  postTokenVerify: jest.fn(),
}));
jest.mock("../../pages/NewPassword/postChangePassword", () => ({
  postChangePassword: jest.fn(),
}));
jest.mock("../../helpers/notifyError", () => ({ notifyError: jest.fn() }));

import { NewPassword } from "../../pages/NewPassword/NewPassword";
import { postTokenVerify } from "../../pages/NewPassword/postTokenVerify";
import { postChangePassword } from "../../pages/NewPassword/postChangePassword";

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/recoverpwd/the-token"]}>
      <Routes>
        <Route path="/recoverpwd/:key" element={<NewPassword />} />
      </Routes>
    </MemoryRouter>,
  );

describe("NewPassword Page", () => {
  beforeEach(() => jest.clearAllMocks());

  it("changes the password with the token of the link", async () => {
    (postTokenVerify as jest.Mock).mockResolvedValue(true);
    (postChangePassword as jest.Mock).mockResolvedValue(true);
    const successSpy = jest
      .spyOn(notification, "success")
      .mockImplementation(() => {});
    renderPage();
    expect(postTokenVerify).toHaveBeenCalledWith("the-token");
    expect(screen.getByRole("heading")).toHaveTextContent(
      "login.setNewPassword",
    );
    const password = screen.getByPlaceholderText("login.chooseNewPassword");
    expect(password).toHaveAttribute("autocomplete", "new-password");
    fireEvent.change(password, { target: { value: "new-secret" } });
    fireEvent.change(screen.getByPlaceholderText("login.confirmYourPassword"), {
      target: { value: "new-secret" },
    });
    const button = screen.getByRole("button", { name: /login.updatePassword/ });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() =>
      expect(postChangePassword).toHaveBeenCalledWith(
        "the-token",
        "new-secret",
      ),
    );
    await waitFor(() => expect(successSpy).toHaveBeenCalled());
    successSpy.mockRestore();
  });

  it("refuses passwords that do not match", async () => {
    (postTokenVerify as jest.Mock).mockResolvedValue(true);
    renderPage();
    fireEvent.change(screen.getByPlaceholderText("login.chooseNewPassword"), {
      target: { value: "one" },
    });
    fireEvent.change(screen.getByPlaceholderText("login.confirmYourPassword"), {
      target: { value: "two" },
    });
    expect(
      await screen.findByText("login.passwordDoNotMatch"),
    ).toBeInTheDocument();
  });

  it("says when the link is not valid any more, with a way back", async () => {
    (postTokenVerify as jest.Mock).mockResolvedValue(false);
    renderPage();
    expect(
      await screen.findByRole("heading", { name: "login.linkNotValidAnymore" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText("login.chooseNewPassword"),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /login.backToLogin/ }));
    expect(mockNavigate).toHaveBeenCalledWith("/");
  });
});
