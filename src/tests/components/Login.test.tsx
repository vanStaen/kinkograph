import "../mocks/matchMedia";
import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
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

jest.mock("../../store/authStore", () => ({
  authStore: {
    hasAccess: false,
    login: jest.fn(),
    setIsGuest: jest.fn(),
    setHasAccess: jest.fn(),
  },
}));

jest.mock("../../store/userStore", () => ({
  userStore: { fetchUserData: jest.fn() },
}));

jest.mock("../../helpers/notifyError", () => ({ notifyError: jest.fn() }));
jest.mock("../../component/Login/postVerifyEmailLink", () => ({
  postVerifyEmailLink: jest.fn(),
}));
jest.mock("../../store/calls/postEmailExist", () => ({
  postEmailExist: jest.fn(),
}));
jest.mock("../../component/PasswordRecover/postSendRecoverLink", () => ({
  postSendRecoverLink: jest.fn(),
}));
jest.mock("../../store/calls/postLoginCode", () => ({
  postLoginCode: jest.fn(),
}));
jest.mock("../../store/calls/getGiveGuestAccess", () => ({
  getGiveGuestAccess: jest.fn(),
}));

import {
  ERROR_EMAIL_NOT_VERIFIED,
  ERROR_PASSWORD_INCORRECT,
  ERROR_USER_NOT_FOUND,
  LoginForm,
} from "../../component/Login/LoginForm";
import { Login } from "../../component/Login/Login";
import { AuthSwitch } from "../../component/Login/AuthSwitch";
import { authStore } from "../../store/authStore";
import { userStore } from "../../store/userStore";
import { notifyError } from "../../helpers/notifyError";
import { postVerifyEmailLink } from "../../component/Login/postVerifyEmailLink";
import { postLoginCode } from "../../store/calls/postLoginCode";
import { getGiveGuestAccess } from "../../store/calls/getGiveGuestAccess";
import { ApiError } from "../../helpers/errors";

const login = authStore.login as jest.Mock;

const renderInRouter = (ui: React.ReactElement) =>
  render(<MemoryRouter>{ui}</MemoryRouter>);

const identifierInput = () =>
  screen.getByPlaceholderText("login.emailOrUsername") as HTMLInputElement;
const passwordInput = () =>
  screen.getByPlaceholderText("login.password") as HTMLInputElement;

const fillAndSubmit = (identifier: string, password = "secret") => {
  fireEvent.change(identifierInput(), { target: { value: identifier } });
  fireEvent.change(passwordInput(), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "login.logMeIn" }));
};

// The content of the notifications is rendered by antd outside the form
const lastNotification = (spy: jest.SpyInstance) =>
  spy.mock.calls[spy.mock.calls.length - 1][0];

describe("LoginForm", () => {
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    errorSpy = jest.spyOn(notification, "error").mockImplementation(() => {});
  });

  afterEach(() => errorSpy.mockRestore());

  it("has a title, and the autocomplete hints of a login form", () => {
    renderInRouter(<LoginForm />);
    expect(screen.getByRole("heading")).toHaveTextContent("login.welcomeBack");
    expect(identifierInput()).toHaveAttribute("autocomplete", "username");
    expect(passwordInput()).toHaveAttribute("autocomplete", "current-password");
    // "Remember me" is checked by default, as it always was
    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  it("logs in with an email (lower case) and the remember flag", async () => {
    login.mockResolvedValue(undefined);
    renderInRouter(<LoginForm />);
    fillAndSubmit("Me@Example.com");
    await waitFor(() =>
      expect(login).toHaveBeenCalledWith(
        "me@example.com",
        null,
        "secret",
        true,
      ),
    );
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/"));
  });

  it("logs in with a username, for a browser session when not remembered", async () => {
    login.mockResolvedValue(undefined);
    renderInRouter(<LoginForm />);
    fireEvent.click(screen.getByRole("checkbox"));
    fillAndSubmit("clem");
    await waitFor(() =>
      expect(login).toHaveBeenCalledWith(null, "clem", "secret", false),
    );
  });

  it("shows a loading button while logging in", async () => {
    let resolve: (value?: string) => void;
    login.mockReturnValue(new Promise((r) => (resolve = r)));
    renderInRouter(<LoginForm />);
    fillAndSubmit("clem");
    const button = screen.getByRole("button", { name: /login.logMeIn/ });
    await waitFor(() => expect(button).toHaveClass("ant-btn-loading"));
    await act(async () => resolve());
    await waitFor(() => expect(button).not.toHaveClass("ant-btn-loading"));
  });

  it("says when the password is incorrect, with a way to recover it", async () => {
    login.mockResolvedValue(ERROR_PASSWORD_INCORRECT);
    renderInRouter(<LoginForm />);
    fillAndSubmit("me@example.com");
    await waitFor(() => expect(errorSpy).toHaveBeenCalled());
    const config = lastNotification(errorSpy);
    expect(config.title).toBe("login.passwordIsIncorrect");

    // The recover button of the notification opens the recovery form,
    // prefilled with the email typed
    const { getByRole } = render(<>{config.description}</>);
    fireEvent.click(getByRole("button", { name: "login.recoverPassword" }));
    expect(
      await screen.findByRole("heading", { name: "login.recoverYourPassword" }),
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Email")).toHaveValue("me@example.com");
  });

  it("offers a new verification link when the email is not verified", async () => {
    login.mockResolvedValue(ERROR_EMAIL_NOT_VERIFIED);
    (postVerifyEmailLink as jest.Mock).mockResolvedValue(true);
    const successSpy = jest
      .spyOn(notification, "success")
      .mockImplementation(() => {});
    renderInRouter(<LoginForm />);
    fillAndSubmit("Me@Example.com");
    await waitFor(() => expect(errorSpy).toHaveBeenCalled());
    const config = lastNotification(errorSpy);
    expect(config.title).toBe("login.emailNotVerifyYet");

    const { getByRole } = render(<>{config.description}</>);
    fireEvent.click(getByRole("button", { name: /sendNewVerificationLink/ }));
    await waitFor(() =>
      expect(postVerifyEmailLink).toHaveBeenCalledWith("me@example.com", "en"),
    );
    await waitFor(() => expect(successSpy).toHaveBeenCalled());
    successSpy.mockRestore();
  });

  it("says when there is no account with this email or username", async () => {
    login.mockResolvedValue(ERROR_USER_NOT_FOUND);
    renderInRouter(<LoginForm />);
    fillAndSubmit("nobody");
    await waitFor(() => expect(errorSpy).toHaveBeenCalled());
    expect(lastNotification(errorSpy).title).toBe("login.userDoesNotExist");
  });

  it("says why when the server can't answer", async () => {
    const error = new ApiError("offline");
    login.mockRejectedValue(error);
    renderInRouter(<LoginForm />);
    fillAndSubmit("clem");
    await waitFor(() =>
      expect(notifyError).toHaveBeenCalledWith(error, "errors.actions.login"),
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("keeps the typed email between the login and the recovery forms", async () => {
    renderInRouter(<LoginForm />);
    fireEvent.change(identifierInput(), {
      target: { value: "first@example.com" },
    });
    fireEvent.change(passwordInput(), { target: { value: "secret" } });
    fireEvent.click(
      screen.getByRole("button", { name: "login.forgotPassword" }),
    );

    const email = await screen.findByPlaceholderText("Email");
    expect(email).toHaveValue("first@example.com");
    fireEvent.change(email, { target: { value: "Second@Example.com" } });
    fireEvent.click(screen.getByRole("button", { name: /iRememberNow/ }));

    await waitFor(() =>
      expect(identifierInput()).toHaveValue("second@example.com"),
    );
    // The password is not brought back
    expect(passwordInput()).toHaveValue("");
  });

  it("does not prefill the recovery form with a username", async () => {
    renderInRouter(<LoginForm />);
    fireEvent.change(identifierInput(), { target: { value: "clem" } });
    fireEvent.click(
      screen.getByRole("button", { name: "login.forgotPassword" }),
    );
    expect(await screen.findByPlaceholderText("Email")).toHaveValue("");
  });
});

describe("Login", () => {
  beforeEach(() => jest.clearAllMocks());

  it("logs in with an access code", async () => {
    (postLoginCode as jest.Mock).mockResolvedValue({ access: true, id: 4 });
    renderInRouter(<Login mode="code" setMode={jest.fn()} />);
    expect(screen.getByRole("heading")).toHaveTextContent("login.codeTitle");
    const boxes = screen.getAllByRole("textbox");
    expect(boxes).toHaveLength(6);
    "abc123"
      .split("")
      .forEach((char, index) =>
        fireEvent.input(boxes[index], { target: { value: char } }),
      );
    await waitFor(() => expect(postLoginCode).toHaveBeenCalledWith("abc123"));
    await waitFor(() =>
      expect(authStore.setHasAccess).toHaveBeenCalledWith(true),
    );
    expect(authStore.setIsGuest).toHaveBeenCalledWith(false);
    expect(userStore.fetchUserData).toHaveBeenCalled();
  });

  it("opens a guest session with the guest code", async () => {
    (postLoginCode as jest.Mock).mockResolvedValue({
      access: true,
      id: "guest",
    });
    renderInRouter(<Login mode="code" setMode={jest.fn()} />);
    const boxes = screen.getAllByRole("textbox");
    expect(boxes[0]).toHaveAttribute("autocapitalize", "none");
    "Kg42xZ"
      .split("")
      .forEach((char, index) =>
        fireEvent.input(boxes[index], { target: { value: char } }),
      );
    await waitFor(() => expect(postLoginCode).toHaveBeenCalledWith("Kg42xZ"));
    await waitFor(() =>
      expect(authStore.setHasAccess).toHaveBeenCalledWith(true),
    );
    expect(authStore.setIsGuest).toHaveBeenCalledWith(true);
    expect(userStore.fetchUserData).not.toHaveBeenCalled();
    // To the gallery, also when the welcome page is shown on /signup
    expect(mockNavigate).toHaveBeenCalledWith("/");
  });

  it("says when the access code is wrong, and empties the boxes", async () => {
    const errorSpy = jest
      .spyOn(notification, "error")
      .mockImplementation(() => {});
    (postLoginCode as jest.Mock).mockRejectedValue(
      new ApiError("unknown", "Wrong access code!", 400),
    );
    renderInRouter(<Login mode="code" setMode={jest.fn()} />);
    const boxes = screen.getAllByRole("textbox");
    "ABC123"
      .split("")
      .forEach((char, index) =>
        fireEvent.input(boxes[index], { target: { value: char } }),
      );
    // Sent as typed: codes are case sensitive
    await waitFor(() => expect(postLoginCode).toHaveBeenCalledWith("ABC123"));
    await waitFor(() => expect(errorSpy).toHaveBeenCalled());
    expect(lastNotification(errorSpy).title).toBe("login.wrongCode");
    await waitFor(() =>
      screen
        .getAllByRole("textbox")
        .forEach((box) => expect(box).toHaveValue("")),
    );
    expect(authStore.setHasAccess).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("enters as a guest", async () => {
    (getGiveGuestAccess as jest.Mock).mockResolvedValue({ access: true });
    renderInRouter(<Login mode="login" setMode={jest.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: "login.accessAsGuest" }),
    );
    await waitFor(() =>
      expect(authStore.setHasAccess).toHaveBeenCalledWith(true),
    );
    expect(authStore.setIsGuest).toHaveBeenCalledWith(true);
    expect(mockNavigate).toHaveBeenCalledWith("/");
  });

  it("says why the guest access failed", async () => {
    const error = new ApiError("server");
    (getGiveGuestAccess as jest.Mock).mockRejectedValue(error);
    renderInRouter(<Login mode="code" setMode={jest.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: "login.accessAsGuest" }),
    );
    await waitFor(() =>
      expect(notifyError).toHaveBeenCalledWith(
        error,
        "login.guestAccessFailed",
      ),
    );
    expect(authStore.setHasAccess).not.toHaveBeenCalled();
  });

  it("has no guest access on the sign up form", () => {
    renderInRouter(<Login mode="signup" setMode={jest.fn()} />);
    expect(
      screen.queryByRole("button", { name: "login.accessAsGuest" }),
    ).not.toBeInTheDocument();
  });
});

describe("AuthSwitch", () => {
  it("switches between the forms with buttons", () => {
    const setMode = jest.fn();
    const { rerender } = render(<AuthSwitch mode="login" setMode={setMode} />);
    fireEvent.click(screen.getByRole("button", { name: "login.signUp" }));
    expect(setMode).toHaveBeenLastCalledWith("signup");
    fireEvent.click(screen.getByRole("button", { name: "login.useCode" }));
    expect(setMode).toHaveBeenLastCalledWith("code");

    rerender(<AuthSwitch mode="code" setMode={setMode} />);
    fireEvent.click(screen.getByRole("button", { name: "login.useAccount" }));
    expect(setMode).toHaveBeenLastCalledWith("login");

    rerender(<AuthSwitch mode="signup" setMode={setMode} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "login.login" }));
    expect(setMode).toHaveBeenLastCalledWith("login");
  });
});
