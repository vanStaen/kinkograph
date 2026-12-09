import "../mocks/matchMedia";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { notification } from "antd";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "de-DE", changeLanguage: jest.fn() },
  }),
}));

jest.mock("../../store/calls/postEmailExist", () => ({
  postEmailExist: jest.fn(),
}));
jest.mock("../../component/PasswordRecover/postSendRecoverLink", () => ({
  postSendRecoverLink: jest.fn(),
}));
jest.mock("../../helpers/notifyError", () => ({ notifyError: jest.fn() }));

import { PasswordRecover } from "../../component/PasswordRecover/PasswordRecover";
import { postEmailExist } from "../../store/calls/postEmailExist";
import { postSendRecoverLink } from "../../component/PasswordRecover/postSendRecoverLink";
import { notifyError } from "../../helpers/notifyError";
import { ApiError } from "../../helpers/errors";

const sendButton = () =>
  screen.getByRole("button", { name: /login.sendPasswortResetEmail/ });

describe("PasswordRecover", () => {
  beforeEach(() => jest.clearAllMocks());

  it("is prefilled with the email of the login form", () => {
    render(<PasswordRecover email="me@example.com" onBack={jest.fn()} />);
    expect(screen.getByPlaceholderText("Email")).toHaveValue("me@example.com");
    expect(screen.getByPlaceholderText("Email")).toHaveAttribute(
      "autocomplete",
      "email",
    );
  });

  it("says under the field when the email does not exist", async () => {
    (postEmailExist as jest.Mock).mockResolvedValue(false);
    render(<PasswordRecover email="nobody@example.com" onBack={jest.fn()} />);
    fireEvent.click(sendButton());
    expect(
      await screen.findByText("login.emailDoesNotExist"),
    ).toBeInTheDocument();
    expect(sendButton()).toBeDisabled();
    expect(postSendRecoverLink).not.toHaveBeenCalled();

    // Typing again clears the message
    fireEvent.change(screen.getByPlaceholderText("Email"), {
      target: { value: "other@example.com" },
    });
    await waitFor(() =>
      expect(
        screen.queryByText("login.emailDoesNotExist"),
      ).not.toBeInTheDocument(),
    );
    expect(sendButton()).toBeEnabled();
  });

  it("sends the link, shows the loading button, then goes back with the email", async () => {
    (postEmailExist as jest.Mock).mockResolvedValue(true);
    let sent: (value: boolean) => void;
    (postSendRecoverLink as jest.Mock).mockReturnValue(
      new Promise((resolve) => (sent = resolve)),
    );
    const successSpy = jest
      .spyOn(notification, "success")
      .mockImplementation(() => {});
    const onBack = jest.fn();
    render(<PasswordRecover email="Me@Example.com" onBack={onBack} />);
    fireEvent.click(sendButton());
    await waitFor(() =>
      expect(postSendRecoverLink).toHaveBeenCalledWith("me@example.com", "de"),
    );
    await waitFor(() => expect(sendButton()).toHaveClass("ant-btn-loading"));
    sent(true);
    await waitFor(() => expect(onBack).toHaveBeenCalledWith("me@example.com"));
    expect(successSpy).toHaveBeenCalled();
    successSpy.mockRestore();
  });

  it("says why when the link could not be sent", async () => {
    const error = new ApiError("network");
    (postEmailExist as jest.Mock).mockRejectedValue(error);
    const onBack = jest.fn();
    render(<PasswordRecover email="me@example.com" onBack={onBack} />);
    fireEvent.click(sendButton());
    await waitFor(() =>
      expect(notifyError).toHaveBeenCalledWith(
        error,
        "login.recoverEmailNotSent",
      ),
    );
    expect(onBack).not.toHaveBeenCalled();
  });

  it("goes back to the login with a button", () => {
    const onBack = jest.fn();
    render(<PasswordRecover onBack={onBack} />);
    fireEvent.change(screen.getByPlaceholderText("Email"), {
      target: { value: "Typed@Example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /login.iRememberNow/ }));
    expect(onBack).toHaveBeenCalledWith("typed@example.com");
  });
});
