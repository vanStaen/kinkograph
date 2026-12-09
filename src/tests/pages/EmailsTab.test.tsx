import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, string>) =>
      options?.defaultValue ??
      (options ? `${key} ${JSON.stringify(options)}` : key),
  }),
}));
jest.mock("../../pages/Admin/Emails/emailsApi", () => ({
  fetchEmailTemplates: jest.fn(),
  saveEmailTemplate: jest.fn(),
  resetEmailTemplate: jest.fn(),
  previewEmailTemplate: jest.fn(),
  sendTestEmail: jest.fn(),
}));
jest.mock("../../helpers/notifyError", () => ({ notifyError: jest.fn() }));

import { EmailsTab } from "../../pages/Admin/Emails/EmailsTab";
import {
  EmailTemplate,
  fetchEmailTemplates,
  previewEmailTemplate,
  resetEmailTemplate,
  saveEmailTemplate,
  sendTestEmail,
} from "../../pages/Admin/Emails/emailsApi";
import { notifyError } from "../../helpers/notifyError";
import { ApiError } from "../../helpers/errors";

const mockFetch = fetchEmailTemplates as jest.Mock;
const mockPreview = previewEmailTemplate as jest.Mock;
const mockSave = saveEmailTemplate as jest.Mock;
const mockReset = resetEmailTemplate as jest.Mock;
const mockTest = sendTestEmail as jest.Mock;

const template = (overrides: Partial<EmailTemplate> = {}): EmailTemplate => ({
  key: "passwordRecovery",
  name: "Password recovery",
  description: "Sent when someone asks for a new password",
  variables: [
    { name: "username", description: "Username", sample: "jane" },
    { name: "link", description: "Link", sample: "https://x/y" },
  ],
  subject: "Reset your password",
  html: "Hello {{username}}",
  defaultSubject: "Reset your password",
  defaultHtml: "Hello {{username}}",
  customized: false,
  updatedAt: null,
  ...overrides,
});

const TEMPLATES = [
  template(),
  template({
    key: "emailVerification",
    name: "Email verification",
    subject: "Edited subject",
    html: "<p>Edited</p>",
    defaultSubject: "Confirm",
    defaultHtml: "Confirm {{link}}",
    customized: true,
  }),
];

beforeAll(() => {
  // jsdom has no ResizeObserver: antd's auto-sized text area needs one
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia =
    window.matchMedia ||
    ((query: string) =>
      ({
        matches: false,
        media: query,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
        onchange: null,
      }) as MediaQueryList);
});

beforeEach(() => {
  jest.clearAllMocks();
  mockFetch.mockResolvedValue(TEMPLATES);
  mockPreview.mockImplementation(async (_key, draft) => ({
    subject: draft.subject.replace("{{username}}", "jane"),
    html: `<html>${draft.html.replace("{{username}}", "jane")}</html>`,
  }));
});

const subjectInput = () =>
  screen.getByLabelText("adminEmails.subject") as HTMLInputElement;
const bodyInput = () =>
  screen.getByLabelText("adminEmails.body") as HTMLTextAreaElement;
// The name of a button also holds the label of its icon
const button = (name: string) =>
  screen.getByRole("button", { name: new RegExp(name.replace(".", "\\.")) });
const confirmButton = (text: string) =>
  Array.from(
    document.querySelectorAll<HTMLButtonElement>(".kgConfirm button"),
  ).find((b) => b.textContent === text)!;

const renderTab = async (onDirtyChange?: (dirty: boolean) => void) => {
  render(<EmailsTab onDirtyChange={onDirtyChange} />);
  await screen.findByText("adminEmails.title");
};

describe("EmailsTab", () => {
  it("lists the templates and opens the first one", async () => {
    await renderTab();
    expect(screen.getAllByText("Password recovery").length).toBeGreaterThan(0);
    expect(screen.getByText("Email verification")).toBeInTheDocument();
    expect(screen.getByText("adminEmails.edited")).toBeInTheDocument();
    expect(subjectInput().value).toBe("Reset your password");
    expect(bodyInput().value).toBe("Hello {{username}}");
    expect(screen.getByText("{{username}}")).toBeInTheDocument();
    expect(screen.getByText("{{link}}")).toBeInTheDocument();
  });

  it("shows the preview in a sandboxed frame", async () => {
    await renderTab();
    const frame = screen.getByTitle("adminEmails.preview");
    expect(frame).toHaveAttribute("sandbox", "");
    await waitFor(() =>
      expect(frame).toHaveAttribute("srcdoc", "<html>Hello jane</html>"),
    );
    expect(mockPreview).toHaveBeenCalledWith("passwordRecovery", {
      subject: "Reset your password",
      html: "Hello {{username}}",
    });
  });

  it("updates the preview as the body is edited", async () => {
    await renderTab();
    fireEvent.change(bodyInput(), { target: { value: "Bye {{username}}" } });
    await waitFor(() =>
      expect(screen.getByTitle("adminEmails.preview")).toHaveAttribute(
        "srcdoc",
        "<html>Bye jane</html>",
      ),
    );
  });

  it("inserts a variable where the cursor is", async () => {
    await renderTab();
    const body = bodyInput();
    fireEvent.focus(body);
    body.setSelectionRange(6, 6);
    fireEvent.click(screen.getByText("{{link}}"));
    expect(bodyInput().value).toBe("Hello {{link}}{{username}}");

    fireEvent.focus(subjectInput());
    subjectInput().setSelectionRange(0, 0);
    fireEvent.click(screen.getByText("{{username}}"));
    expect(subjectInput().value).toBe("{{username}}Reset your password");
  });

  it("saves the edited subject and body", async () => {
    const onDirtyChange = jest.fn();
    mockSave.mockImplementation(async (key, draft) =>
      template({ ...draft, customized: true }),
    );
    await renderTab(onDirtyChange);
    expect(button("adminEmails.save")).toBeDisabled();

    fireEvent.change(subjectInput(), { target: { value: "New subject" } });
    expect(screen.getByText("adminEmails.unsaved")).toBeInTheDocument();
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(button("adminEmails.save"));

    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith("passwordRecovery", {
        subject: "New subject",
        html: "Hello {{username}}",
      }),
    );
    await waitFor(() =>
      expect(screen.queryByText("adminEmails.unsaved")).not.toBeInTheDocument(),
    );
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    expect(screen.getAllByText("adminEmails.edited")).toHaveLength(2);
  });

  it("tells when the save failed", async () => {
    const error = new ApiError("server");
    mockSave.mockRejectedValue(error);
    await renderTab();
    fireEvent.change(subjectInput(), { target: { value: "New subject" } });
    fireEvent.click(button("adminEmails.save"));
    await waitFor(() =>
      expect(notifyError).toHaveBeenCalledWith(error, "adminEmails.saveFailed"),
    );
    expect(screen.getByText("adminEmails.unsaved")).toBeInTheDocument();
  });

  it("asks before resetting to the default", async () => {
    mockReset.mockResolvedValue(
      template({
        key: "emailVerification",
        name: "Email verification",
        subject: "Confirm",
        html: "Confirm {{link}}",
        defaultSubject: "Confirm",
        defaultHtml: "Confirm {{link}}",
      }),
    );
    await renderTab();
    // The first template is at its default already
    expect(button("adminEmails.reset")).toBeDisabled();

    fireEvent.click(screen.getByText("Email verification"));
    expect(subjectInput().value).toBe("Edited subject");
    fireEvent.click(button("adminEmails.reset"));
    expect(mockReset).not.toHaveBeenCalled();
    fireEvent.click(confirmButton("adminEmails.reset"));

    await waitFor(() =>
      expect(mockReset).toHaveBeenCalledWith("emailVerification"),
    );
    await waitFor(() => expect(subjectInput().value).toBe("Confirm"));
    expect(bodyInput().value).toBe("Confirm {{link}}");
  });

  it("sends a test of the draft to the admin", async () => {
    mockTest.mockResolvedValue({ sent: true, to: "admin@example.com" });
    await renderTab();
    fireEvent.change(bodyInput(), { target: { value: "Draft" } });
    fireEvent.click(button("adminEmails.sendTest"));
    await waitFor(() =>
      expect(mockTest).toHaveBeenCalledWith("passwordRecovery", {
        subject: "Reset your password",
        html: "Draft",
      }),
    );
    expect(
      await screen.findByText(
        'adminEmails.testSent {"email":"admin@example.com"}',
      ),
    ).toBeInTheDocument();
  });

  it("shows why the test email was refused", async () => {
    mockTest.mockRejectedValue(
      new ApiError("server", "SendGrid refused the API key (401)", 502),
    );
    jest.spyOn(console, "error").mockImplementation(() => {});
    await renderTab();
    fireEvent.click(button("adminEmails.sendTest"));
    expect(
      await screen.findByText("SendGrid refused the API key (401)"),
    ).toBeInTheDocument();
    expect(notifyError).not.toHaveBeenCalled();
    (console.error as jest.Mock).mockRestore();
  });

  it("warns before leaving a template with unsaved changes", async () => {
    await renderTab();
    fireEvent.change(subjectInput(), { target: { value: "Changed" } });
    fireEvent.click(screen.getByText("Email verification"));

    // Still on the first template until the changes are discarded
    expect(subjectInput().value).toBe("Changed");
    expect(
      (await screen.findAllByText("adminEmails.discardTitle")).length,
    ).toBeGreaterThan(0);
    fireEvent.click(confirmButton("adminEmails.discard"));
    await waitFor(() => expect(subjectInput().value).toBe("Edited subject"));
  });

  it("does not preview an empty subject", async () => {
    await renderTab();
    fireEvent.change(subjectInput(), { target: { value: " " } });
    expect(
      await screen.findByText("adminEmails.previewEmpty"),
    ).toBeInTheDocument();
  });

  it("shows an error state when the templates can't be loaded", async () => {
    mockFetch.mockRejectedValueOnce(new ApiError("network"));
    render(<EmailsTab />);
    fireEvent.click(await screen.findByText("errors.tryAgain"));
    await screen.findByText("adminEmails.title");
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});
