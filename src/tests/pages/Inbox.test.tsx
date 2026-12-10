import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en" },
  }),
}));
jest.mock("../../pages/Inbox/contactApi", () => ({
  ...jest.requireActual("../../pages/Inbox/contactApi"),
  getContactThread: jest.fn(),
  postContactMessage: jest.fn(),
  postContactRead: jest.fn(),
  postVisitorContactMessage: jest.fn(),
}));
jest.mock("../../helpers/notifyError", () => ({ notifyError: jest.fn() }));

import "../mocks/matchMedia";

import { Inbox } from "../../pages/Inbox/Inbox";
import { Contact } from "../../pages/Contact/Contact";
import {
  getContactThread,
  postContactMessage,
  postContactRead,
  postVisitorContactMessage,
} from "../../pages/Inbox/contactApi";
import { authStore } from "../../store/authStore";

const mockThread = getContactThread as jest.Mock;
const mockPost = postContactMessage as jest.Mock;
const mockRead = postContactRead as jest.Mock;
const mockVisitorPost = postVisitorContactMessage as jest.Mock;

const message = (id: number, text: string, fromAdmin = false, read = true) => ({
  id,
  text,
  fromAdmin,
  read,
  createdAt: "2026-12-01T10:00:00.000Z",
});

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/inbox" element={<Inbox />} />
        <Route path="/contact" element={<Contact />} />
      </Routes>
    </MemoryRouter>,
  );

const setAuth = (hasAccess: boolean, isGuest = false) => {
  authStore.setLoading(false);
  authStore.setHasAccess(hasAccess);
  authStore.setIsGuest(isGuest);
};

beforeEach(() => {
  jest.clearAllMocks();
  mockThread.mockResolvedValue([]);
  mockRead.mockResolvedValue(undefined);
});

afterEach(() => setAuth(false));

describe("Inbox", () => {
  it("shows the conversation of a member and reads the answers", async () => {
    setAuth(true);
    mockThread.mockResolvedValue([
      message(1, "My question"),
      message(2, "Our answer", true, false),
    ]);
    renderAt("/inbox");
    expect(await screen.findByText("Our answer")).toBeInTheDocument();
    expect(screen.getByText("My question")).toBeInTheDocument();
    await waitFor(() => expect(mockRead).toHaveBeenCalled());
    // A member is not asked for a name and an email
    expect(screen.queryByLabelText("inbox.email")).not.toBeInTheDocument();
  });

  it("sends a message of a member", async () => {
    setAuth(true);
    mockPost.mockResolvedValue(message(3, "Hello"));
    renderAt("/inbox");
    const input = await screen.findByLabelText("inbox.placeholder");
    fireEvent.change(input, { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: "inbox.send" }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith("Hello"));
  });

  it.each([
    ["a visitor", false],
    ["a guest", true],
  ])("sends %s to the contact page", async (_, guest) => {
    setAuth(guest, guest);
    renderAt("/inbox");
    expect(await screen.findByLabelText("inbox.email")).toBeInTheDocument();
    expect(mockThread).not.toHaveBeenCalled();
  });
});

describe("close button", () => {
  it("goes back to the gallery when the inbox was opened directly", async () => {
    setAuth(true);
    render(
      <MemoryRouter initialEntries={["/inbox"]}>
        <Routes>
          <Route path="/" element={<div>gallery</div>} />
          <Route path="/inbox" element={<Inbox />} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "inbox.close" }));
    expect(await screen.findByText("gallery")).toBeInTheDocument();
  });
});

describe("Contact", () => {
  it("sends a member to the inbox", async () => {
    setAuth(true);
    renderAt("/contact");
    await waitFor(() => expect(mockThread).toHaveBeenCalled());
  });

  it("lets a visitor write with a name and an email", async () => {
    setAuth(false);
    mockVisitorPost.mockResolvedValue(message(1, "Hi team"));
    renderAt("/contact");
    const send = screen.getByRole("button", { name: "inbox.send" });
    fireEvent.change(screen.getByLabelText("inbox.placeholder"), {
      target: { value: "Hi team" },
    });
    // Not without a name and a valid email
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText("inbox.name"), {
      target: { value: "Ann" },
    });
    fireEvent.change(screen.getByLabelText("inbox.email"), {
      target: { value: "ann@example.com" },
    });
    expect(send).toBeEnabled();
    fireEvent.click(send);
    await waitFor(() =>
      expect(mockVisitorPost).toHaveBeenCalledWith({
        name: "Ann",
        email: "ann@example.com",
        text: "Hi team",
        honeypot: "",
      }),
    );
    expect(await screen.findByText("inbox.sentByEmail")).toBeInTheDocument();
  });
});
