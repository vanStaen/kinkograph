import "../mocks/matchMedia";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { notification } from "antd";

const mockNavigate = jest.fn();

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "fr-FR", changeLanguage: jest.fn() },
  }),
}));

jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockNavigate,
}));

jest.mock("../../component/SignUpForm/postUsernameTaken", () => ({
  postUsernameTaken: jest.fn(),
}));
jest.mock("../../store/calls/postEmailExist", () => ({
  postEmailExist: jest.fn(),
}));
jest.mock("../../component/SignUpForm/postAddUser", () => ({
  postAddUser: jest.fn(),
}));
jest.mock("../../component/Login/postVerifyEmailLink", () => ({
  postVerifyEmailLink: jest.fn(),
}));
jest.mock("../../helpers/notifyError", () => ({ notifyError: jest.fn() }));

import { SignUpForm } from "../../component/SignUpForm/SignUpForm";
import { postUsernameTaken } from "../../component/SignUpForm/postUsernameTaken";
import { postEmailExist } from "../../store/calls/postEmailExist";
import { postAddUser } from "../../component/SignUpForm/postAddUser";
import { postVerifyEmailLink } from "../../component/Login/postVerifyEmailLink";
import { ApiError } from "../../helpers/errors";

const usernameTaken = postUsernameTaken as jest.Mock;

const renderForm = (onSignedUp = jest.fn()) => {
  render(
    <MemoryRouter>
      <SignUpForm onSignedUp={onSignedUp} />
    </MemoryRouter>,
  );
  return onSignedUp;
};

const type = (placeholder: string, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), {
    target: { value },
  });

const fillForm = () => {
  type("login.firstName", "Ana");
  type("login.lastName", "Lys");
  type("login.pickUsername", "ana_lys");
  type("Email", "Ana@Example.com");
  type("login.choosePassword", "secret-pass");
  type("login.confirmYourPassword", "secret-pass");
  screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
};

const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: "login.createAccount" }));

describe("SignUpForm", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usernameTaken.mockResolvedValue(false);
    (postEmailExist as jest.Mock).mockResolvedValue(false);
  });

  it("has the autocomplete hints of a sign up form, names on one row", () => {
    renderForm();
    expect(screen.getByPlaceholderText("login.pickUsername")).toHaveAttribute(
      "autocomplete",
      "username",
    );
    expect(screen.getByPlaceholderText("login.choosePassword")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
    expect(
      screen.getByPlaceholderText("login.confirmYourPassword"),
    ).toHaveAttribute("autocomplete", "new-password");
    expect(
      screen.getByPlaceholderText("login.firstName").closest(".authForm__row"),
    ).toContainElement(screen.getByPlaceholderText("login.lastName"));
    expect(
      screen.getByRole("link", { name: "login.termsService" }),
    ).toHaveAttribute("href", "/service");
    expect(
      screen.getByRole("link", { name: "login.privacyPolicy" }),
    ).toHaveAttribute("href", "/privacy");
  });

  it.each([
    ["ab", "login.usernameLength"],
    ["two words", "login.spacesinUsername"],
    ["me@example.com", "login.usernameShouldNotBeAnEmail"],
    ["semi;colon", "login.usernameCharacters"],
    ["admin", "login.forbiddenUsername"],
  ])("refuses %j without asking the server", async (username, message) => {
    renderForm();
    type("login.pickUsername", username);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(usernameTaken).not.toHaveBeenCalled();
  });

  it("asks the server once the typing stopped, and says when it is taken", async () => {
    usernameTaken.mockResolvedValue(true);
    renderForm();
    type("login.pickUsername", "an");
    type("login.pickUsername", "ana");
    type("login.pickUsername", "anais");
    expect(
      await screen.findByText("login.usernameIsAlreadyTaken"),
    ).toBeInTheDocument();
    // Debounced: only the last value was checked
    expect(usernameTaken).toHaveBeenCalledTimes(1);
    expect(usernameTaken).toHaveBeenCalledWith("anais");
  });

  it("ignores the late answer about a username changed since", async () => {
    let answerFirst: (taken: boolean) => void;
    usernameTaken
      .mockImplementationOnce(
        () => new Promise<boolean>((resolve) => (answerFirst = resolve)),
      )
      .mockResolvedValue(false);
    renderForm();
    type("login.pickUsername", "taken_one");
    await waitFor(() => expect(usernameTaken).toHaveBeenCalledTimes(1));
    type("login.pickUsername", "free_one");
    await waitFor(() => expect(usernameTaken).toHaveBeenCalledTimes(2));
    answerFirst(true);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(
      screen.queryByText("login.usernameIsAlreadyTaken"),
    ).not.toBeInTheDocument();
  });

  it("says when the email already has an account", async () => {
    (postEmailExist as jest.Mock).mockResolvedValue(true);
    renderForm();
    type("Email", "taken@example.com");
    expect(
      await screen.findByText("login.emailAlreadyInUse"),
    ).toBeInTheDocument();
  });

  it("requires the adult and terms checkboxes", async () => {
    renderForm();
    submit();
    expect(
      await screen.findByText("login.pleaseConfirm18"),
    ).toBeInTheDocument();
    expect(screen.getByText("login.pleaseAcceptTerms")).toBeInTheDocument();
    expect(postAddUser).not.toHaveBeenCalled();
  });

  it("says when the passwords do not match", async () => {
    renderForm();
    type("login.choosePassword", "one");
    type("login.confirmYourPassword", "two");
    expect(
      await screen.findByText("login.passwordsDoNotMatch"),
    ).toBeInTheDocument();
  });

  it("creates the account and sends the verification link", async () => {
    (postAddUser as jest.Mock).mockResolvedValue({});
    (postVerifyEmailLink as jest.Mock).mockResolvedValue(true);
    const successSpy = jest
      .spyOn(notification, "success")
      .mockImplementation(() => {});
    const onSignedUp = renderForm();
    fillForm();
    submit();
    await waitFor(() =>
      expect(postAddUser).toHaveBeenCalledWith(
        "Ana",
        "Lys",
        "ana_lys",
        "ana@example.com",
        "secret-pass",
        null,
        "fr",
      ),
    );
    await waitFor(() => expect(onSignedUp).toHaveBeenCalled());
    expect(postVerifyEmailLink).toHaveBeenCalledWith("ana@example.com", "fr");
    expect(successSpy).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith("/");
    successSpy.mockRestore();
  });

  it("shows why the server refused the account", async () => {
    (postAddUser as jest.Mock).mockRejectedValue(
      new ApiError("unknown", "Email already associated with an account!", 400),
    );
    const errorSpy = jest
      .spyOn(notification, "error")
      .mockImplementation(() => {});
    const onSignedUp = renderForm();
    fillForm();
    submit();
    await waitFor(() => expect(errorSpy).toHaveBeenCalled());
    expect(errorSpy.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        title: "errors.actions.signup",
        description: "Email already associated with an account!",
      }),
    );
    expect(onSignedUp).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
