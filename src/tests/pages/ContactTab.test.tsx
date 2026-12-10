import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import "../mocks/matchMedia";

jest.mock("../../pages/Admin/Contact/contactAdminApi", () => ({
  fetchAdminContact: jest.fn(),
  markContactThreadRead: jest.fn(),
  replyToContact: jest.fn(),
}));

import { ContactTab } from "../../pages/Admin/Contact/ContactTab";
import {
  AdminContact,
  fetchAdminContact,
  markContactThreadRead,
  replyToContact,
} from "../../pages/Admin/Contact/contactAdminApi";

const mockFetch = fetchAdminContact as jest.Mock;
const mockRead = markContactThreadRead as jest.Mock;
const mockReply = replyToContact as jest.Mock;

const DATA: AdminContact = {
  unreadCount: 2,
  threads: [
    {
      key: "user-5",
      user: { id: 5, username: "jane", archived: false },
      visitor: null,
      unreadCount: 2,
      messages: [
        {
          id: 1,
          text: "Where are my pictures?",
          fromAdmin: false,
          read: false,
          createdAt: "2026-12-01T10:00:00.000Z",
        },
      ],
    },
    {
      key: "visitor-ann@example.com",
      user: null,
      visitor: { name: "Ann", email: "ann@example.com" },
      unreadCount: 0,
      messages: [
        {
          id: 2,
          text: "Hello",
          fromAdmin: false,
          read: true,
          createdAt: "2026-11-30T10:00:00.000Z",
        },
      ],
    },
  ],
};

const renderTab = (onUnreadCount = jest.fn()) =>
  render(
    <MemoryRouter>
      <ContactTab onUnreadCount={onUnreadCount} />
    </MemoryRouter>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockFetch.mockResolvedValue(DATA);
  mockRead.mockResolvedValue(undefined);
  mockReply.mockResolvedValue(undefined);
});

describe("ContactTab", () => {
  it("lists the threads and reports the unread count", async () => {
    const onUnreadCount = jest.fn();
    renderTab(onUnreadCount);
    expect(await screen.findByText("@jane")).toBeInTheDocument();
    expect(screen.getByText("Ann")).toBeInTheDocument();
    expect(onUnreadCount).toHaveBeenCalledWith(2);
  });

  it("opens a member's thread, marks it read and answers", async () => {
    renderTab();
    fireEvent.click(await screen.findByText("@jane"));
    await waitFor(() => expect(mockRead).toHaveBeenCalledWith("user-5"));
    fireEvent.change(screen.getByLabelText("Answer"), {
      target: { value: "Thanks!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send/ }));
    await waitFor(() => expect(mockReply).toHaveBeenCalledWith(5, "Thanks!"));
  });

  it("answers a visitor by email", async () => {
    renderTab();
    fireEvent.click(await screen.findByText("Ann"));
    expect(
      screen.getByRole("link", { name: /Answer by email/ }),
    ).toHaveAttribute(
      "href",
      expect.stringContaining("mailto:ann@example.com"),
    );
    expect(mockRead).not.toHaveBeenCalled();
  });

  it("says when there is no message", async () => {
    mockFetch.mockResolvedValue({ threads: [], unreadCount: 0 });
    renderTab();
    expect(
      await screen.findByText("No contact message yet"),
    ).toBeInTheDocument();
  });
});
